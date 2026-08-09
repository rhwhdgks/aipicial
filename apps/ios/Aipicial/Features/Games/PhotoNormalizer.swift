import UIKit

enum PhotoNormalizer {
    static let maximumBytes = 512_000
    static let maximumDimension: CGFloat = 640

    static func jpegData(from sourceData: Data) -> Data? {
        guard let image = UIImage(data: sourceData) else { return nil }
        return jpegData(from: image)
    }

    static func jpegData(from image: UIImage) -> Data? {
        let sourceSize = image.size
        guard sourceSize.width > 0, sourceSize.height > 0 else { return nil }
        let scale = min(1, maximumDimension / max(sourceSize.width, sourceSize.height))
        let targetSize = CGSize(
            width: max(1, (sourceSize.width * scale).rounded()),
            height: max(1, (sourceSize.height * scale).rounded())
        )
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let normalized = UIGraphicsImageRenderer(size: targetSize, format: format).image { context in
            UIColor.black.setFill()
            context.fill(CGRect(origin: .zero, size: targetSize))
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
        for quality in [0.82, 0.72, 0.62, 0.52, 0.42] {
            if let data = normalized.jpegData(compressionQuality: quality),
               data.count <= maximumBytes {
                return data
            }
        }
        return nil
    }
}
