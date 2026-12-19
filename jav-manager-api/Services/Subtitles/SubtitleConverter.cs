using Ude;

namespace jav_manager_api.Services;

public static class SubtitleConverter
{
    public static string ConvertSrtToVtt(string srt)
    {
        var lines = srt.Replace("\r\n", "\n").Replace("\r", "\n").Split('\n');
        var result = new System.Text.StringBuilder();
        result.AppendLine("WEBVTT");
        result.AppendLine();

        var i = 0;
        while (i < lines.Length)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrEmpty(line)) { i++; continue; }

            if (int.TryParse(line, out _))
            {
                i++;
                if (i < lines.Length && lines[i].Contains("-->"))
                {
                    result.AppendLine(lines[i].Replace(',', '.'));
                    i++;
                    while (i < lines.Length && !string.IsNullOrEmpty(lines[i]))
                    {
                        result.AppendLine(lines[i]);
                        i++;
                    }
                    result.AppendLine();
                }
                continue;
            }

            i++;
        }

        return result.ToString();
    }

    public static string ConvertAssToVtt(string ass)
    {
        var lines = ass.Replace("\r\n", "\n").Replace("\r", "\n").Split('\n');
        var result = new System.Text.StringBuilder();
        result.AppendLine("WEBVTT");
        result.AppendLine();

        var inEvents = false;
        foreach (var rawLine in lines)
        {
            var line = rawLine.Trim();
            if (line.StartsWith("[Events]", StringComparison.OrdinalIgnoreCase))
            {
                inEvents = true;
                continue;
            }
            if (inEvents && line.StartsWith("["))
            {
                inEvents = false;
                continue;
            }
            if (!inEvents || !line.StartsWith("Dialogue:", StringComparison.OrdinalIgnoreCase))
                continue;

            var parts = line.Substring("Dialogue:".Length).Split(',', 10);
            if (parts.Length < 10) continue;

            var start = parts[1].Trim();
            var end = parts[2].Trim();
            var text = parts[9].Trim()
                .Replace("\\N", "\n").Replace("\\n", "\n")
                .Replace("{\\", "<").Replace("}", ">");

            result.AppendLine($"{start} --> {end}");
            result.AppendLine(text);
            result.AppendLine();
        }

        return result.ToString();
    }

    public static System.Text.Encoding? DetectEncoding(byte[] rawData)
    {
        var detector = new CharsetDetector();
        detector.Feed(rawData, 0, rawData.Length);
        detector.DataEnd();

        if (detector.Charset == null) return null;
        try
        {
            return System.Text.Encoding.GetEncoding(detector.Charset);
        }
        catch
        {
            return null;
        }
    }
}
