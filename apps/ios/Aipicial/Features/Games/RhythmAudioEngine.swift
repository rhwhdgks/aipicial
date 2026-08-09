import AVFoundation
import Darwin
import Foundation

@MainActor
final class RhythmAudioEngine {
    private let engine = AVAudioEngine()
    private let beatPlayer = AVAudioPlayerNode()
    private let fruitPlayer = AVAudioPlayerNode()
    private let sampleRate = 44_100.0

    private lazy var beatBuffer = tone(frequency: 540, duration: 0.07, volume: 0.10, square: true)
    private lazy var accentBuffer = tone(frequency: 880, duration: 0.07, volume: 0.14, square: true)
    private lazy var fruitBuffers: [RhythmFruit: AVAudioPCMBuffer] = [
        .strawberry: tone(frequency: 760, duration: 0.115, volume: 0.14),
        .carrot: tone(frequency: 620, duration: 0.115, volume: 0.14, square: true),
        .watermelon: tone(frequency: 470, duration: 0.115, volume: 0.14),
        .koreanMelon: tone(frequency: 690, duration: 0.115, volume: 0.14),
        .melon: tone(frequency: 550, duration: 0.115, volume: 0.14),
    ]
    private lazy var failureStartBuffer = tone(
        frequency: 190,
        duration: 0.32,
        volume: 0.13,
        wave: .sawtooth
    )
    private lazy var failureEndBuffer = tone(
        frequency: 125,
        duration: 0.38,
        volume: 0.10,
        wave: .sawtooth
    )

    private var started = false

    init() {
        engine.attach(beatPlayer)
        engine.attach(fruitPlayer)
        let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 1)!
        engine.connect(beatPlayer, to: engine.mainMixerNode, format: format)
        engine.connect(fruitPlayer, to: engine.mainMixerNode, format: format)
    }

    func prepare() {
        guard !started else { return }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
            engine.prepare()
            try engine.start()
            beatPlayer.play()
            fruitPlayer.play()
            started = true
        } catch {
            started = false
        }
    }

    func resetBeatSchedule() {
        prepare()
        beatPlayer.stop()
        beatPlayer.play()
    }

    func scheduleBeat(atServerMs targetMs: Int64, serverClockOffsetMs: Int64, accent: Bool) {
        prepare()
        guard started else { return }
        let serverNow = Int64(Date().timeIntervalSince1970 * 1_000) + serverClockOffsetMs
        let delay = max(0, Double(targetMs - serverNow) / 1_000)
        let buffer = accent ? accentBuffer : beatBuffer
        schedule(buffer, on: beatPlayer, delay: delay)
    }

    func playFruit(_ fruit: RhythmFruit) {
        prepare()
        guard started, let buffer = fruitBuffers[fruit] else { return }
        fruitPlayer.scheduleBuffer(buffer, at: nil, options: .interrupts)
    }

    func playFailure() {
        prepare()
        guard started else { return }
        fruitPlayer.stop()
        fruitPlayer.play()
        fruitPlayer.scheduleBuffer(failureStartBuffer)
        schedule(failureEndBuffer, on: fruitPlayer, delay: 0.11)
    }

    func stop() {
        beatPlayer.stop()
        fruitPlayer.stop()
        engine.stop()
        started = false
    }

    private func schedule(_ buffer: AVAudioPCMBuffer, on player: AVAudioPlayerNode, delay: TimeInterval) {
        guard delay > 0.005 else {
            player.scheduleBuffer(buffer)
            return
        }
        let hostTime = mach_absolute_time() + AVAudioTime.hostTime(forSeconds: delay)
        let time = AVAudioTime(hostTime: hostTime)
        player.scheduleBuffer(buffer, at: time)
    }

    private func tone(
        frequency: Double,
        duration: Double,
        volume: Float,
        square: Bool = false,
        wave: ToneWave? = nil
    ) -> AVAudioPCMBuffer {
        let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 1)!
        let frameCount = AVAudioFrameCount(duration * sampleRate)
        let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frameCount)!
        buffer.frameLength = frameCount
        let channel = buffer.floatChannelData![0]
        for frame in 0..<Int(frameCount) {
            let progress = Double(frame) / Double(frameCount)
            let phase = 2 * Double.pi * frequency * Double(frame) / sampleRate
            let sample: Double
            switch wave ?? (square ? .square : .sine) {
            case .sine:
                sample = sin(phase)
            case .square:
                sample = sin(phase) >= 0 ? 1.0 : -1.0
            case .sawtooth:
                sample = 2 * (Double(frame) * frequency / sampleRate).truncatingRemainder(dividingBy: 1) - 1
            }
            let envelope = pow(max(0, 1 - progress), 2.2)
            channel[frame] = Float(sample * envelope) * volume
        }
        return buffer
    }
}

private enum ToneWave {
    case sine
    case square
    case sawtooth
}
