using SkiaSharp;

namespace PortfolioAPI.Infrastructure.Services
{
    /// <summary>
    /// The image library behind uploads. Kept in one place so the validator and
    /// the local storage decode the same way.
    /// </summary>
    internal static class ImageCodec
    {
        /// <summary>Reads the header only. Null when the bytes are not a supported image.</summary>
        public static SKCodec? Open(byte[] bytes)
        {
            using var data = SKData.CreateCopy(bytes);
            return SKCodec.Create(data);
        }

        /// <summary>
        /// Decodes the first frame to sRGB and turns it upright. Re-encoding drops
        /// the EXIF orientation, so without this a phone photo would end up sideways.
        /// </summary>
        /// <exception cref="InvalidDataException">The image is truncated or corrupt.</exception>
        public static SKBitmap Decode(SKCodec codec)
        {
            using var srgb = SKColorSpace.CreateSrgb();
            var alpha = codec.Info.AlphaType == SKAlphaType.Opaque ? SKAlphaType.Opaque : SKAlphaType.Premul;
            var bitmap = new SKBitmap(new SKImageInfo(codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, alpha, srgb));

            var result = codec.GetPixels(bitmap.Info, bitmap.GetPixels());
            if (result != SKCodecResult.Success)
            {
                bitmap.Dispose();
                throw new InvalidDataException($"The image could not be decoded ({result}).");
            }

            return Upright(bitmap, codec.EncodedOrigin);
        }

        /// <summary>Encodes as WebP, scaled down to <paramref name="maxWidth"/> but never up.</summary>
        public static byte[] EncodeWebp(SKBitmap source, int maxWidth, int quality)
        {
            if (source.Width <= maxWidth)
                return Encode(source, quality);

            var height = Math.Max(1, (int)Math.Round(source.Height * ((double)maxWidth / source.Width)));
            using var resized = source.Resize(
                source.Info.WithSize(maxWidth, height),
                new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear))
                ?? throw new InvalidOperationException("The image could not be resized.");
            return Encode(resized, quality);
        }

        private static byte[] Encode(SKBitmap bitmap, int quality)
        {
            using var data = bitmap.Encode(SKEncodedImageFormat.Webp, quality)
                ?? throw new InvalidOperationException("The image could not be encoded.");
            return data.ToArray();
        }

        private static SKBitmap Upright(SKBitmap bitmap, SKEncodedOrigin origin)
        {
            if (origin is SKEncodedOrigin.TopLeft or SKEncodedOrigin.Default)
                return bitmap;

            var sideways = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
                or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
            var w = sideways ? bitmap.Height : bitmap.Width;
            var h = sideways ? bitmap.Width : bitmap.Height;

            var matrix = origin switch
            {
                SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
                SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
                SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
                SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightTop => new SKMatrix(0, -1, w, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, w, -1, 0, h, 0, 0, 1),
                SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, h, 0, 0, 1),
                _ => SKMatrix.Identity
            };

            using (bitmap)
            {
                var upright = new SKBitmap(bitmap.Info.WithSize(w, h));
                using var canvas = new SKCanvas(upright);
                canvas.Clear(SKColors.Transparent);
                canvas.SetMatrix(matrix);
                canvas.DrawBitmap(bitmap, 0, 0, SKSamplingOptions.Default);
                return upright;
            }
        }
    }
}
