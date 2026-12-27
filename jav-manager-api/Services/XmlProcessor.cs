using System.Text.RegularExpressions;
using System.Xml;
using jav_manager_api.Models;
using Serilog;

namespace jav_manager_api.Services;

public class XmlProcessor
{
    private static readonly Regex FirstDigitsRegex = new(@"\d+", RegexOptions.Compiled);
    private static readonly Regex FourDigitYearRegex = new(@"(19|20)\d{2}", RegexOptions.Compiled);

    public Movie? ParseXmlFile(string xmlFileLocation)
    {
        try
        {
            var xmlDoc = new XmlDocument();
            xmlDoc.Load(xmlFileLocation);

            var title = (xmlDoc.GetElementsByTagName("title")[0]?.InnerText ?? string.Empty).Trim();
            var plot = (xmlDoc.GetElementsByTagName("plot")[0]?.InnerText ?? string.Empty).Trim();

            var releaseDate = (
                FirstNonEmpty(
                    xmlDoc.GetElementsByTagName("release")[0]?.InnerText,
                    xmlDoc.GetElementsByTagName("releasedate")[0]?.InnerText,
                    xmlDoc.GetElementsByTagName("premiered")[0]?.InnerText
                ) ?? string.Empty).Trim();

            var year = ParseYear(xmlDoc.GetElementsByTagName("year")[0]?.InnerText, releaseDate);
            var runtime = ParseRuntime(xmlDoc.GetElementsByTagName("runtime")[0]?.InnerText);

            var studio = (xmlDoc.GetElementsByTagName("studio")[0]?.InnerText ?? string.Empty).Trim();
            var director = (xmlDoc.GetElementsByTagName("director")[0]?.InnerText ?? string.Empty).Trim();
            var label = (xmlDoc.GetElementsByTagName("label")[0]?.InnerText ?? string.Empty).Trim();

            var genres = GetGenres(title, xmlDoc.GetElementsByTagName("genre"));
            var tags = GetTags(title, xmlDoc.GetElementsByTagName("tag"));
            var actors = GetActors(xmlDoc.GetElementsByTagName("actor"));

            if (!string.IsNullOrEmpty(label))
            {
                if (!genres.Contains(label, StringComparer.OrdinalIgnoreCase)) genres.Add(label);
                if (!tags.Contains(label, StringComparer.OrdinalIgnoreCase)) tags.Add(label);
            }

            // 兼容 Kodi / Jellyfin / Emby / JavSP / MDCx 的番号节点
            var explicitId = ExtractExplicitId(xmlDoc);

            var movie = new Movie
            {
                ImdbId = explicitId,
                Title = title,
                Plot = plot,
                Year = year,
                Runtime = runtime,
                Director = director,
                Studio = studio,
                ReleaseDate = releaseDate,
            };

            movie.MovieActors = actors
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(a => new MovieActor
                {
                    ImdbId = movie.ImdbId,
                    Actor = new Actor { Name = a }
                }).ToList();

            movie.MovieGenres = genres
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(g => new MovieGenre
                {
                    ImdbId = movie.ImdbId,
                    Genre = new Genre { Name = g }
                }).ToList();

            movie.MovieTags = tags
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(t => new MovieTag
                {
                    ImdbId = movie.ImdbId,
                    Tag = new Tag { Name = t }
                }).ToList();

            return movie;
        }
        catch (Exception ex)
        {
            Log.Error("An error occurs when processing xml: {Path}. {Message}", xmlFileLocation, ex.Message);
            return null;
        }
    }

    private static string ExtractExplicitId(XmlDocument xmlDoc)
    {
        var num = xmlDoc.GetElementsByTagName("num")[0]?.InnerText?.Trim();
        if (!string.IsNullOrWhiteSpace(num)) return num;

        var uniqueNodes = xmlDoc.GetElementsByTagName("uniqueid");
        string? fallbackUnique = null;
        foreach (XmlNode node in uniqueNodes)
        {
            var text = node.InnerText?.Trim();
            if (string.IsNullOrWhiteSpace(text)) continue;
            var typeAttr = node.Attributes?["type"]?.Value;
            var defaultAttr = node.Attributes?["default"]?.Value;
            if (string.Equals(typeAttr, "num", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(defaultAttr, "true", StringComparison.OrdinalIgnoreCase))
            {
                return text;
            }
            fallbackUnique ??= text;
        }
        if (!string.IsNullOrWhiteSpace(fallbackUnique)) return fallbackUnique;

        var id = xmlDoc.GetElementsByTagName("id")[0]?.InnerText?.Trim();
        return !string.IsNullOrWhiteSpace(id) ? id : string.Empty;
    }

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

    private static int ParseYear(string? rawYear, string releaseDate)
    {
        if (!string.IsNullOrWhiteSpace(rawYear))
        {
            var m = FourDigitYearRegex.Match(rawYear);
            if (m.Success && int.TryParse(m.Value, out var y)) return y;
        }
        if (!string.IsNullOrWhiteSpace(releaseDate))
        {
            var m = FourDigitYearRegex.Match(releaseDate);
            if (m.Success && int.TryParse(m.Value, out var y)) return y;
        }
        return 0;
    }

    private static int ParseRuntime(string? rawRuntime)
    {
        if (string.IsNullOrWhiteSpace(rawRuntime)) return 0;
        if (int.TryParse(rawRuntime.Trim(), out var exact)) return Math.Max(0, exact);
        var m = FirstDigitsRegex.Match(rawRuntime);
        return m.Success && int.TryParse(m.Value, out var parsed) ? Math.Max(0, parsed) : 0;
    }

    private static List<string> GetGenres(string title, XmlNodeList rawGenres)
    {
        var genres = new List<string>();
        foreach (XmlNode rawGenre in rawGenres)
        {
            var genre = rawGenre.InnerText.Trim();
            if (!string.IsNullOrEmpty(genre) && (string.IsNullOrEmpty(title) || !title.Contains(genre, StringComparison.Ordinal)))
            {
                genres.Add(genre);
            }
        }
        return genres;
    }

    private static List<string> GetTags(string title, XmlNodeList rawTags)
    {
        var tags = new List<string>();
        foreach (XmlNode rawTag in rawTags)
        {
            var tag = rawTag.InnerText.Trim();
            if (!string.IsNullOrEmpty(tag) && (string.IsNullOrEmpty(title) || !title.Contains(tag, StringComparison.Ordinal)))
            {
                tags.Add(tag);
            }
        }
        return tags;
    }

    private static List<string> GetActors(XmlNodeList rawActors)
    {
        var actors = new List<string>();
        foreach (XmlNode rawActor in rawActors)
        {
            var nameNodes = rawActor.SelectNodes("name");
            if (nameNodes == null) continue;
            foreach (XmlNode n in nameNodes)
            {
                var actor = n.InnerText.Trim();
                if (!string.IsNullOrEmpty(actor))
                {
                    actors.Add(actor);
                }
            }
        }
        return actors;
    }
}
