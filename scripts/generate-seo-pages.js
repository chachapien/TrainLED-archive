const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA_FILE = path.join(ROOT, "data", "displays.json");
const SEO_DIR = path.join(ROOT, "seo");
const BASE_URL = "https://chachapien.github.io/TrainLED-archive/";

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function slug(value) {
    return String(value ?? "default")
        .normalize("NFKC")
        .replace(/[^a-zA-Z0-9_-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "default";
}

function makeDisplayUrl(company, type, series) {
    const params = new URLSearchParams();

    params.set("company", company.id);
    params.set("type", type.id);

    if (type.noSeriesSelect !== true && series.id != null) {
        params.set("series", series.id);
    }

    return `display.html?${params.toString()}`;
}

function getDisplayNames(displays) {
    return displays
        .map(display => display.name)
        .filter(Boolean);
}

function makePage(company, type, series, url) {
    const companyName = company.name || "";
    const typeName = type.name || "";
    const seriesName = series.name || "";

    const line = series.line || type.line || "";

    const title = type.noSeriesSelect === true
        ? `${typeName} LED行先表示・方向幕`
        : `${typeName} ${seriesName} LED行先表示・方向幕`;

    const description =
        `${companyName}の${title}を掲載しています。` +
        `${line ? `${line}などで使用される` : ""}` +
        "鉄道車両の行先表示・方向幕を紹介します。";

    const displays = Array.isArray(series.displays)
        ? series.displays
        : [];

    const displayList = displays.map(display => {
        const name = escapeHtml(display.name || "名称未設定");
        const category = escapeHtml(display.category || "");
        const station = escapeHtml(display.station || "");

        const images = Array.isArray(display.images)
            ? display.images
            : [];

        const imageInfo = images
            .map(item => item.station)
            .filter(Boolean)
            .join("、");

        return `
            <li>
                <strong>${name}</strong>
                ${category ? `（${category}）` : ""}
                ${station ? `<span>撮影駅：${station}</span>` : ""}
                ${imageInfo ? `<span>撮影駅：${escapeHtml(imageInfo)}</span>` : ""}
            </li>
        `;
    }).join("\n");

    return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>${escapeHtml(title)} - ${escapeHtml(companyName)} | 行先表示の広場</title>

<meta name="description" content="${escapeHtml(description)}">

<link rel="canonical" href="${BASE_URL}${url}">

<meta name="robots" content="index,follow">

</head>
<body>

<header>
    <a href="${BASE_URL}">行先表示の広場</a>
</header>

<main>
    <nav>
        <a href="${BASE_URL}">トップページ</a>
        /
        ${escapeHtml(companyName)}
        /
        ${escapeHtml(typeName)}
    </nav>

    <h1>${escapeHtml(companyName)} ${escapeHtml(title)}</h1>

    ${line ? `<p>関連路線：${escapeHtml(line)}</p>` : ""}

    <p>
        ${escapeHtml(companyName)}の${escapeHtml(typeName)}
        ${escapeHtml(seriesName)}に関する行先表示・方向幕の記録です。
    </p>

    <h2>掲載している行先表示</h2>

    ${displays.length > 0
        ? `<ul>${displayList}</ul>`
        : "<p>現在、掲載画像はありません。</p>"
    }

    <p>
        <a href="${BASE_URL}${url.replace(/^seo\/.*?\/index\.html$/, makeDisplayUrl(company, type, series))}">
            この車両の方向幕を見る
        </a>
    </p>
</main>

<footer>
    行先表示の広場
</footer>

</body>
</html>`;
}

function main() {
    if (!fs.existsSync(DATA_FILE)) {
        throw new Error("data/displays.json が見つかりません。");
    }

    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

    fs.rmSync(SEO_DIR, { recursive: true, force: true });
    fs.mkdirSync(SEO_DIR, { recursive: true });

    const sitemapUrls = new Set([
        BASE_URL,
        `${BASE_URL}company.html`,
        `${BASE_URL}type.html`,
        `${BASE_URL}series.html`
    ]);

    let pageCount = 0;

    for (const company of data.companies || []) {
        for (const type of company.types || []) {
            for (const series of type.series || []) {
                const companySlug = slug(company.id);
                const typeSlug = slug(type.id);
                const seriesSlug = slug(series.id ?? series.name ?? "default");

                const relativePath =
                    `seo/${companySlug}/${typeSlug}/${seriesSlug}/index.html`;

                const outputPath = path.join(ROOT, relativePath);

                fs.mkdirSync(path.dirname(outputPath), {
                    recursive: true
                });

                const html = makePage(
                    company,
                    type,
                    series,
                    relativePath
                );

                fs.writeFileSync(outputPath, html, "utf8");

                sitemapUrls.add(`${BASE_URL}${relativePath}`);
                pageCount++;
            }
        }
    }

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...sitemapUrls].map(url =>
    `    <url><loc>${escapeHtml(url)}</loc></url>`
).join("\n")}
</urlset>`;

    fs.writeFileSync(
        path.join(ROOT, "sitemap.xml"),
        sitemap,
        "utf8"
    );

    console.log(`${pageCount}件の検索用ページを生成しました。`);
}

main();