using SkiaSharp;

namespace PortfolioAPI.UnitTests
{
    /// <summary>Small real images for the upload tests.</summary>
    internal static class TestImages
    {
        public static byte[] Png(int width = 4, int height = 4) => Encode(SKEncodedImageFormat.Png, width, height);

        public static byte[] Jpeg(int width = 4, int height = 4) => Encode(SKEncodedImageFormat.Jpeg, width, height);

        public static byte[] Webp(int width = 4, int height = 4) => Encode(SKEncodedImageFormat.Webp, width, height);

        // SkiaSharp reads GIF but does not write it, so these are fixed 4x4 files.
        public static byte[] Gif() => Convert.FromBase64String(
            "R0lGODlhBAAEAIEAAAAAAAAAAAAAAAAAACH5BAgKAAAALAAAAAAEAAQAAAgJAAEIHEiwIICAADs=");

        /// <summary>Three frames.</summary>
        public static byte[] AnimatedGif() => Convert.FromBase64String(
            "R0lGODlhBAAEAIEAAAAAAAAAAAAAAAAAACH5BAgKAAAALAAAAAAEAAQAAAgJAAEIHEiwIICAACH5BAgKAAAALAAAAAAEAAQAgf8AAAAAAAAAAAAAAAgJAAEIHEiwIICAACH5BAgKAAAALAAAAAAEAAQAgQD/AAAAAAAAAAAAAAgJAAEIHEiwIICAADs=");

        /// <summary>
        /// Stored 32x16, red then blue, with an EXIF orientation of 6 as phones
        /// write it: upright it is 16x32 with red on top.
        /// </summary>
        public static byte[] SidewaysJpeg() => Convert.FromBase64String(
            "/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAQACADAREAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAYH/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/EABYBAQEBAAAAAAAAAAAAAAAAAAAIBv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AM6Y5SICAWElYBfo9VSAgFhJWAf/2Q==");

        private static byte[] Encode(SKEncodedImageFormat format, int width, int height)
        {
            using var bitmap = new SKBitmap(width, height);
            bitmap.Erase(SKColors.SteelBlue);
            using var data = bitmap.Encode(format, 80);
            return data.ToArray();
        }
    }
}
