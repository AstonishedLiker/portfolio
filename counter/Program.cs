using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;

// Self-hosted, privacy-friendly view counter for hexaliker.fr.
// Deliberately does NOT log IP addresses, and stores only the referrer
// hostname (never full URLs, which can carry tokens in query strings).

public class Program
{
    private static string _connStr = "counter.db";

    public static void Main(string[] args)
    {
        var port = Environment.GetEnvironmentVariable("PORT") ?? "8080";
        var dbPath = Environment.GetEnvironmentVariable("DATABASE_PATH") ?? "counter.db";
        var allowedOrigin = Environment.GetEnvironmentVariable("ALLOWED_ORIGIN") ?? "*";
        _connStr = $"Data Source={dbPath}";

        var builder = WebApplication.CreateBuilder(args);
        builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

        builder.Services.AddCors(options =>
        {
            options.AddDefaultPolicy(policy =>
            {
                if (allowedOrigin == "*")
                {
                    policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
                }
                else
                {
                    policy.WithOrigins(allowedOrigin.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                          .AllowAnyHeader().AllowAnyMethod();
                }
            });
        });

        var app = builder.Build();
        app.UseCors();

        // Create schema on startup.
        using (var conn = new SqliteConnection(_connStr))
        {
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                CREATE TABLE IF NOT EXISTS hits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    page TEXT NOT NULL,
                    referrer TEXT NOT NULL DEFAULT '',
                    ts TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE INDEX IF NOT EXISTS idx_hits_page ON hits(page);
                CREATE INDEX IF NOT EXISTS idx_hits_ts ON hits(ts);
                """;
            cmd.ExecuteNonQuery();
        }

        app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
        app.MapPost("/api/hit", HandleHit);
        app.MapGet("/api/count", HandleCount);
        app.MapGet("/api/stats", () => Results.Ok(BuildStats()));
        app.MapGet("/stats", () => Results.Content(RenderStatsPage(BuildStats()), "text/html; charset=utf-8"));
        app.MapGet("/stats/", () => Results.Content(RenderStatsPage(BuildStats()), "text/html; charset=utf-8"));

        app.Run();
    }

    // ---------- Helpers ----------

    // Extract only the host from a referrer URL. Returns "" for direct/none.
    private static string ReferrerHost(string? referrer)
    {
        if (string.IsNullOrWhiteSpace(referrer)) return "";
        if (Uri.TryCreate(referrer.Trim(), UriKind.Absolute, out var uri))
            return uri.Host.ToLowerInvariant();
        return "";
    }

    private static bool IsValidPage(string? page)
    {
        if (string.IsNullOrWhiteSpace(page)) return false;
        if (page.Length > 200) return false;
        return page.StartsWith("/")
            && !page.Contains("..")
            && !page.Contains('\n')
            && !page.Contains('\r');
    }

    // ---------- Endpoint handlers ----------

    private static async Task<IResult> HandleHit(HttpRequest req)
    {
        JsonDocument body;
        try
        {
            body = await JsonDocument.ParseAsync(req.Body);
        }
        catch
        {
            return Results.BadRequest(new { error = "invalid JSON" });
        }

        var root = body.RootElement;
        var page = root.TryGetProperty("page", out var p) ? p.GetString() : null;
        var referrer = root.TryGetProperty("referrer", out var r) ? r.GetString() : null;

        if (!IsValidPage(page))
            return Results.BadRequest(new { error = "invalid page" });

        var host = ReferrerHost(referrer);

        using var conn = new SqliteConnection(_connStr);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT INTO hits (page, referrer) VALUES ($page, $referrer);";
        cmd.Parameters.AddWithValue("$page", page);
        cmd.Parameters.AddWithValue("$referrer", host);
        cmd.ExecuteNonQuery();

        return Results.Ok(new { ok = true });
    }

    private static IResult HandleCount(string? page)
    {
        if (!IsValidPage(page))
            return Results.BadRequest(new { error = "invalid page" });

        using var conn = new SqliteConnection(_connStr);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM hits WHERE page = $page;";
        cmd.Parameters.AddWithValue("$page", page);
        var count = Convert.ToInt64(cmd.ExecuteScalar() ?? 0L);

        return Results.Ok(new { page, count });
    }

    // ---------- Stats ----------

    private static Dictionary<string, object?> BuildStats()
    {
        using var conn = new SqliteConnection(_connStr);
        conn.Open();

        long Scalar(string sql)
        {
            using var c = conn.CreateCommand();
            c.CommandText = sql;
            var v = c.ExecuteScalar();
            return v == null || v == DBNull.Value ? 0L : Convert.ToInt64(v);
        }

        List<Dictionary<string, object?>> Rows(string sql, int limit)
        {
            var list = new List<Dictionary<string, object?>>();
            using var c = conn.CreateCommand();
            c.CommandText = sql;
            using var r = c.ExecuteReader();
            while (r.Read())
            {
                list.Add(new Dictionary<string, object?>
                {
                    ["label"] = r.IsDBNull(0) ? "" : r.GetString(0),
                    ["count"] = r.GetInt64(1)
                });
            }
            return list.Take(limit).ToList();
        }

        var total = Scalar("SELECT COUNT(*) FROM hits;");
        var today = Scalar("SELECT COUNT(*) FROM hits WHERE date(ts) = date('now');");
        var month = Scalar("SELECT COUNT(*) FROM hits WHERE strftime('%Y-%m', ts) = strftime('%Y-%m', 'now');");
        var distinctPages = Scalar("SELECT COUNT(DISTINCT page) FROM hits;");

        var topPages = Rows("SELECT page, COUNT(*) c FROM hits GROUP BY page ORDER BY c DESC;", 15);
        var topReferrers = Rows("SELECT referrer, COUNT(*) c FROM hits GROUP BY referrer ORDER BY c DESC;", 15);

        var perDay = new List<Dictionary<string, object?>>();
        using (var c = conn.CreateCommand())
        {
            c.CommandText = """
                SELECT date(ts) d, COUNT(*) c FROM hits
                WHERE ts >= datetime('now', '-30 days')
                GROUP BY date(ts) ORDER BY d ASC;
                """;
            using var r = c.ExecuteReader();
            while (r.Read())
            {
                perDay.Add(new Dictionary<string, object?>
                {
                    ["label"] = r.GetString(0),
                    ["count"] = r.GetInt64(1)
                });
            }
        }

        return new Dictionary<string, object?>
        {
            ["total"] = total,
            ["today"] = today,
            ["month"] = month,
            ["distinctPages"] = distinctPages,
            ["topPages"] = topPages,
            ["topReferrers"] = topReferrers,
            ["perDay"] = perDay
        };
    }

    // ---------- Stats HTML page ----------

    private static string RenderStatsPage(Dictionary<string, object?> s)
    {
        long total = Convert.ToInt64(s["total"]);
        long today = Convert.ToInt64(s["today"]);
        long month = Convert.ToInt64(s["month"]);
        long distinctPages = Convert.ToInt64(s["distinctPages"]);
        var topPages = (List<Dictionary<string, object?>>)s["topPages"]!;
        var topReferrers = (List<Dictionary<string, object?>>)s["topReferrers"]!;
        var perDay = (List<Dictionary<string, object?>>)s["perDay"]!;

        static string Esc(string? v) => System.Net.WebUtility.HtmlEncode(v ?? "");

        string RenderBarRows(List<Dictionary<string, object?>> rows, Func<string, string> labelFn)
        {
            if (rows.Count == 0)
                return "<tr><td colspan=\"3\" style=\"color:var(--muted-foreground)\">No data yet.</td></tr>";
            var max = rows.Max(r => Convert.ToInt64(r["count"]));
            var sb = new StringBuilder();
            foreach (var row in rows)
            {
                var label = labelFn((string)row["label"]!);
                var count = Convert.ToInt64(row["count"]);
                var pct = max > 0 ? (int)Math.Round(count * 100.0 / max) : 0;
                sb.Append("<tr><td>").Append(Esc(label)).Append("</td>")
                  .Append("<td style=\"text-align:right\">").Append(count).Append("</td>")
                  .Append("<td style=\"width:40%\"><div class=\"stats-bar\"><div class=\"stats-bar-fill\" style=\"width:")
                  .Append(pct).Append("%\"></div></div></td></tr>");
            }
            return sb.ToString();
        }

        var maxDay = perDay.Count > 0 ? perDay.Max(d => Convert.ToInt64(d["count"])) : 0;
        var chart = new StringBuilder("<div class=\"chart\">");
        if (perDay.Count == 0)
        {
            chart.Append("<p style=\"color:var(--muted-foreground)\">No data yet.</p>");
        }
        else
        {
            foreach (var d in perDay)
            {
                var label = (string)d["label"]!;
                var count = Convert.ToInt64(d["count"]);
                var h = maxDay > 0 ? (int)Math.Round(count * 100.0 / maxDay) : 0;
                var shortLabel = label.Length >= 10 ? label[5..] : label;
                chart.Append("<div class=\"chart-col\" title=\"").Append(Esc(label)).Append(": ").Append(count).Append(" views\">")
                     .Append("<div class=\"chart-bar\" style=\"height:").Append(Math.Max(h, 2)).Append("%\"></div>")
                     .Append("<span class=\"chart-label\">").Append(Esc(shortLabel)).Append("</span></div>");
            }
        }
        chart.Append("</div>");

        const string template = """
            <!DOCTYPE html>
            <html lang="en">
            <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="robots" content="noindex">
            <title>Statistics · Alexis Lecam</title>
            <script>
              (function(){try{var t=localStorage.getItem("theme");
              if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark");}}catch(_){}})();
            </script>
            <style>
              :root{--background:oklch(1 0 0);--foreground:oklch(0.145 0 0);--card:oklch(1 0 0);
              --muted:oklch(0.97 0 0);--muted-foreground:oklch(0.556 0 0);--primary:oklch(0.546 0.215 262);
              --border:oklch(0.922 0 0);--radius-lg:1rem;
              --font-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
              --font-sans:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}
              .dark{--background:oklch(0.16 0.005 262);--foreground:oklch(0.985 0 0);--card:oklch(0.205 0.005 262);
              --muted:oklch(0.269 0.005 262);--muted-foreground:oklch(0.708 0 0);--primary:oklch(0.707 0.165 254);
              --border:oklch(1 0 0 / 10%);}
              *{box-sizing:border-box;margin:0;padding:0;}
              body{min-height:100vh;background:var(--background);color:var(--foreground);
              font-family:var(--font-sans);line-height:1.6;padding:3rem 1.5rem;-webkit-font-smoothing:antialiased;}
              .container{max-width:46rem;margin:0 auto;}
              h1{font-size:1.75rem;letter-spacing:-0.02em;margin-bottom:0.25rem;}
              h2{font-size:1.15rem;margin:2rem 0 0.75rem;padding-bottom:0.4rem;border-bottom:1px solid var(--border);}
              .sub{color:var(--muted-foreground);font-size:0.95rem;}
              a{color:var(--primary);text-decoration:none;}a:hover{text-decoration:underline;}
              .stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:1rem;margin:1.5rem 0;}
              .stat-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius-lg);padding:1.25rem;text-align:center;}
              .stat-value{font-size:1.75rem;font-weight:700;color:var(--primary);font-family:var(--font-mono);}
              .stat-label{font-size:0.8rem;color:var(--muted-foreground);margin-top:0.25rem;}
              table{width:100%;border-collapse:collapse;margin:0.5rem 0;font-size:0.9rem;}
              th,td{text-align:left;padding:0.6rem 0.75rem;border-bottom:1px solid var(--border);}
              th{font-weight:600;color:var(--muted-foreground);font-size:0.78rem;text-transform:uppercase;letter-spacing:0.05em;}
              td{font-family:var(--font-mono);font-size:0.85rem;}
              tr:hover td{background:var(--muted);}
              .stats-bar{height:0.5rem;background:var(--muted);border-radius:9999px;overflow:hidden;}
              .stats-bar-fill{height:100%;background:var(--primary);border-radius:9999px;}
              .chart{display:flex;align-items:flex-end;gap:4px;height:10rem;margin:1rem 0;padding-top:1rem;}
              .chart-col{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;gap:4px;}
              .chart-bar{width:100%;background:var(--primary);border-radius:4px 4px 0 0;min-height:2px;opacity:0.85;}
              .chart-col:hover .chart-bar{opacity:1;}
              .chart-label{font-size:0.6rem;color:var(--muted-foreground);font-family:var(--font-mono);}
              .note{font-size:0.8rem;color:var(--muted-foreground);margin-top:2rem;padding-top:1rem;border-top:1px solid var(--border);}
            </style>
            </head>
            <body>
            <main class="container">
              <h1>Statistics</h1>
              <p class="sub">Public, privacy-friendly view counts for <a href="/">hexaliker.fr</a>. No IP addresses are logged; referrers are stored as hostnames only.</p>

              <div class="stats-grid">
                <div class="stat-card"><div class="stat-value">%%TOTAL%%</div><div class="stat-label">Total views</div></div>
                <div class="stat-card"><div class="stat-value">%%TODAY%%</div><div class="stat-label">Today</div></div>
                <div class="stat-card"><div class="stat-value">%%MONTH%%</div><div class="stat-label">This month</div></div>
                <div class="stat-card"><div class="stat-value">%%DISTINCT%%</div><div class="stat-label">Pages seen</div></div>
              </div>

              <h2>Views over the last 30 days</h2>
              %%CHART%%

              <h2>Top pages</h2>
              <table>
                <thead><tr><th>Page</th><th style="text-align:right">Views</th><th></th></tr></thead>
                <tbody>%%TOPPAGES%%</tbody>
              </table>

              <h2>Where visitors come from</h2>
              <table>
                <thead><tr><th>Referrer</th><th style="text-align:right">Views</th><th></th></tr></thead>
                <tbody>%%TOPREFERRERS%%</tbody>
              </table>

              <p class="note">Counts are raw page hits and may include refreshes and bots. This page is public on purpose. Data is stored in a single SQLite database on the host.</p>
            </main>
            </body>
            </html>
            """;

        return template
            .Replace("%%TOTAL%%", total.ToString("N0"))
            .Replace("%%TODAY%%", today.ToString("N0"))
            .Replace("%%MONTH%%", month.ToString("N0"))
            .Replace("%%DISTINCT%%", distinctPages.ToString("N0"))
            .Replace("%%CHART%%", chart.ToString())
            .Replace("%%TOPPAGES%%", RenderBarRows(topPages, p => p))
            .Replace("%%TOPREFERRERS%%", RenderBarRows(topReferrers, r => string.IsNullOrEmpty(r) ? "(direct / none)" : r));
    }
}
