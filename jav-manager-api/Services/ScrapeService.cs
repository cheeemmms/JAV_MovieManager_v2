using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;
using Serilog;
using System.Globalization;
using System.Net.Http;
using HtmlAgilityPack;

namespace jav_manager_api.Services;

public class ScrapeService(AppDbContext _context)
{

    public async Task ScrapeActorInfoAsync()
    {
        try
        {
            var actors = await _context.Actors
                .Where(a => a.LastUpdated == string.Empty || a.LastUpdated == null)
                .ToListAsync();

            var index = 0;
            using var httpClient = new HttpClient();
            httpClient.Timeout = TimeSpan.FromSeconds(30);

            foreach (var actor in actors)
            {
                try
                {
                    Log.Debug($"Start to process {index} : {actor.Name}");
                    var cleanActorName = actor.Name.Contains('（')
                        ? actor.Name[..actor.Name.IndexOf('（')]
                        : actor.Name;

                    var queryPage = $"https://www.minnano-av.com/search_result.php?search_scope=actress&search_word={Uri.EscapeDataString(cleanActorName)}&search=+Go+";
                    var htmlContent = await httpClient.GetStringAsync(queryPage);

                    var htmlDoc = new HtmlDocument();
                    htmlDoc.LoadHtml(htmlContent);

                    var actorScorePage = htmlDoc.DocumentNode.SelectSingleNode("//div[@class='act-area']");
                    var actorInfoPage = htmlDoc.DocumentNode.SelectSingleNode("//div[@class='act-profile']");

                    if (actorInfoPage != null && !string.IsNullOrEmpty(actorInfoPage.InnerText))
                    {
                        var dobInfo = actorInfoPage.SelectSingleNode(".//span[text()='生年月日']/following-sibling::p");
                        var bodyInfo = actorInfoPage.SelectSingleNode(".//span[text()='サイズ']/following-sibling::p");

                        var dobText = dobInfo?.InnerText?.Trim() ?? string.Empty;
                        var dobSlice = dobText.Length >= 11 ? dobText[..11] : dobText;
                        if (!string.IsNullOrEmpty(dobSlice) && DateTime.TryParse(dobSlice, out var dob))
                        {
                            actor.DateofBirth = dob.ToString("yyyy-MM-dd");
                        }

                        if (bodyInfo != null)
                        {
                            var bodyInfoList = bodyInfo.InnerText.Trim().Split('/');
                            if (bodyInfoList.Length >= 4)
                            {
                                var heightVal = bodyInfoList[0].Replace("T", "").Trim();
                                actor.Height = string.IsNullOrEmpty(heightVal) ? string.Empty : $"{heightVal}cm";

                                var bustPart = bodyInfoList[1].Trim();
                                var cupMatch = System.Text.RegularExpressions.Regex.Match(bustPart, @"B\s*(\d+)\s*\(\s*([A-Za-z]+)\s*\)");
                                if (cupMatch.Success)
                                {
                                    actor.Bust = cupMatch.Groups[1].Value;
                                    actor.Cup = $"{cupMatch.Groups[2].Value.ToUpperInvariant()} Cup";
                                }
                                else
                                {
                                    actor.Bust = bustPart.Replace("B", "").Trim();
                                    actor.Cup = string.Empty;
                                }

                                actor.Waist = bodyInfoList[2].Replace("W", "").Trim();
                                actor.Hips = bodyInfoList[3].Replace("H", "").Trim();
                            }
                        }
                    }

                    if (actorScorePage != null)
                    {
                        var scoreNodes = actorScorePage.SelectNodes(".//td[@class='t9']");
                        if (scoreNodes != null && scoreNodes.Count >= 10)
                        {
                            actor.Looks = scoreNodes[1]?.InnerText?.Trim() ?? string.Empty;
                            actor.Body = scoreNodes[3]?.InnerText?.Trim() ?? string.Empty;
                            actor.SexAppeal = scoreNodes[7]?.InnerText?.Trim() ?? string.Empty;
                            actor.Overall = scoreNodes[9]?.InnerText?.Trim() ?? string.Empty;
                        }
                    }

                    actor.LastUpdated = DateTime.Now.ToString("yyyy-MM-dd");
                    await _context.SaveChangesAsync();
                    await Task.Delay(1000);
                    index++;
                    Log.Debug($"Complete to process {index} : {actor.Name}");
                }
                catch (Exception ex)
                {
                    Log.Error($"An error occurs when processing actor {actor.Name} information! \n\r");
                    Log.Error(ex.ToString());
                }
            }
        }
        catch (Exception ex)
        {
            Log.Error(ex.ToString());
        }
    }
}
