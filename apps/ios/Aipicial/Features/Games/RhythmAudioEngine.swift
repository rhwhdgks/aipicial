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
        square: Bool = false
    ) -> AVAudioPCMBuffer {
        let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 1)!
        let frameCount = AVAudioFrameCount(duration * sampleRate)
        let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frameCount)!
        buffer.frameLength = frameCount
        let channel = buffer.floatChannelData![0]
        for frame in 0..<Int(frameCount) {
            let progress = Double(frame) / Double(frameCount)
            let phase = 2 * Double.pi * frequency * Double(frame) / sampleRate
            let wave = square ? (sin(phase) >= 0 ? 1.0 : -1.0) : sin(phase)
            let envelope = pow(max(0, 1 - progress), 2.2)
            channel[frame] = Float(wave * envelope) * volume
        }
        return buffer
    }
}
