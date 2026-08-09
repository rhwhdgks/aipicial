import XCTest
import UIKit
@testable import Aipicial

final class PhotoNormalizerTests: XCTestCase {
    func testNormalizesToMemoryOnlyUploadLimits() throws {
        let source = UIGraphicsImageRenderer(size: CGSize(width: 1_200, height: 800)).image { context in
            UIColor.systemPink.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 1_200, height: 800))
        }

        let data = try XCTUnwrap(PhotoNormalizer.jpegData(from: source))
        let decoded = try XCTUnwrap(UIImage(data: data))
        XCTAssertLessThanOrEqual(data.count, PhotoNormalizer.maximumBytes)
        XCTAssertLessThanOrEqual(max(decoded.size.width, decoded.size.height), 640)
        XCTAssertEqual(data.prefix(2), Data([0xff, 0xd8]))
        XCTAssertEqual(data.suffix(2), Data([0xff, 0xd9]))
    }
}
