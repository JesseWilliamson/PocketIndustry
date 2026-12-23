// Sample the centre of the viewport, excluding the status bar and home indicator.
import Foundation
import ImageIO
import CoreGraphics

let width = 48, height = 96
func sample(_ path: String) -> [Int] {
    let url = URL(fileURLWithPath: path) as CFURL
    guard let source = CGImageSourceCreateWithURL(url, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        fatalError("Cannot read the simulator frame")
    }
    var pixels = [UInt8](repeating: 0, count: width * height)
    pixels.withUnsafeMutableBytes { buffer in
        let ctx = CGContext(data: buffer.baseAddress, width: width, height: height,
                            bitsPerComponent: 8, bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(),
                            bitmapInfo: CGImageAlphaInfo.none.rawValue)!
        ctx.interpolationQuality = .high
        ctx.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height)))
    }
    return pixels[(12 * width)..<((height - 12) * width)].map { Int($0) }
}

let frames = CommandLine.arguments.dropFirst().map(sample)
var changing = 0
for (a, b) in zip(frames, frames.dropFirst()) {
    let delta = zip(a, b).reduce(0) { $0 + abs($1.0 - $1.1) } / a.count
    let range = b.max()! - b.min()!
    print("Mean brightness change", delta, "tonal range", range)
    if delta > 2 && range > 40 { changing += 1 }
}
if changing < 2 {
    print("The camera view did not change across enough frames. Inspect the preview artifact.")
    exit(1)
}
print("The simulator displayed a moving scene.")
