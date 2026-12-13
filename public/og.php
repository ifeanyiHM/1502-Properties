
<?php
declare(strict_types=1);

// Live Open Graph tags for social crawlers.
// Apache routes crawler requests for blog and property pages here.

$SITE = 'https://1502properties.com';
$DEFAULT_IMG = $SITE . '/openg.png';

// Load the existing private database configuration.
$privateRoot = dirname(__DIR__);
$configFile = $privateRoot . '/1502-api/config/config.php';
$databaseFile = $privateRoot . '/1502-api/src/Database.php';

if (!is_file($configFile) || !is_file($databaseFile)) {
    http_response_code(500);
    exit;
}

$GLOBALS['APP_CONFIG'] = require $configFile;
require_once $databaseFile;


$html = @file_get_contents(__DIR__ . '/index.html');

if ($html === false) {
    http_response_code(500);
    exit;
}

function out(string $html): never
{
    header('Content-Type: text/html; charset=UTF-8');
    echo $html;
    exit;
}

function e(mixed $value): string
{
    return htmlspecialchars(
        (string) $value,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );
}

// Matches the existing blog URL slug format.
function blog_slug(string $title): string
{
    $title = str_replace('-', ' ', $title);
    $converted = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $title);

    if ($converted !== false) {
        $title = $converted;
    }

    $title = preg_replace('/[^A-Za-z0-9\s]/', '', $title) ?? '';

    return strtolower(
        preg_replace('/\s+/', '-', trim($title)) ?? ''
    );
}

// Matches the existing property URL slug format.
function prop_slug(string $title): string
{
    $title = str_replace('-', ' ', $title);

    $title = preg_replace(
        '/[^\w\s$*_+~.()\'"!\-:@]+/',
        '',
        $title
    ) ?? '';

    return preg_replace('/\s+/', '-', trim($title)) ?? '';
}

function clean(string $value): string
{
    $value = html_entity_decode(
        strip_tags(str_replace('</p>', ' </p>', $value)),
        ENT_QUOTES,
        'UTF-8'
    );

    return trim(
        preg_replace(
            '/\s+/u',
            ' ',
            str_replace("\xC2\xA0", ' ', $value)
        ) ?? ''
    );
}

function abs_img(
    mixed $src,
    string $site,
    string $default
): string {
    if (!is_string($src) || $src === '') {
        return $default;
    }

    if (preg_match('/\.(mp4|webm|ogg)(\?.*)?$/i', $src)) {
        return $default;
    }

    return preg_match('#^https?://#i', $src)
        ? $src
        : $site . '/' . ltrim($src, '/');
}

// Read database rows with a five-minute cache.
function fetch_rows(string $table): array
{
    $queries = [
        'blogs' => 'SELECT title, content, images FROM blogs',
        'properties' => 'SELECT title, src, price, location FROM properties',
    ];

    if (!isset($queries[$table])) {
        return [];
    }

    $cache = sys_get_temp_dir() . '/1502_og_' . $table . '.json';

    if (
        is_file($cache) &&
        time() - filemtime($cache) < 300
    ) {
        $cached = json_decode(
            (string) @file_get_contents($cache),
            true
        );

        if (is_array($cached)) {
            return $cached;
        }
    }

    try {
        $pdo = Database::connection();
        $rows = $pdo->query($queries[$table])->fetchAll();

        foreach ($rows as &$row) {
            $jsonColumn = $table === 'blogs' ? 'images' : 'src';

            $decoded = json_decode(
                (string) ($row[$jsonColumn] ?? '[]'),
                true
            );

            $row[$jsonColumn] = is_array($decoded)
                ? $decoded
                : [];
        }

        unset($row);

        @file_put_contents(
            $cache,
            json_encode(
                $rows,
                JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
            ),
            LOCK_EX
        );

        return $rows;
    } catch (Throwable $error) {
        error_log('1502 OG metadata error: ' . $error->getMessage());

        $cached = json_decode(
            (string) @file_get_contents($cache),
            true
        );

        return is_array($cached) ? $cached : [];
    }
}

$path = rawurldecode(
    parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: ''
);

if (!preg_match(
    '#^/(blog|expandPropertyDetails)/([^/]+)/?$#',
    $path,
    $matches
)) {
    out($html);
}

[, $kind, $slug] = $matches;

$meta = null;

if ($kind === 'blog') {
    foreach (fetch_rows('blogs') as $blog) {
        $title = (string) ($blog['title'] ?? '');

        if ($title === '' || blog_slug($title) !== $slug) {
            continue;
        }

        preg_match(
            '/<p[^>]*>(?:(?!<\/p>)[\s\S])*?\S[\s\S]*?<\/p>/i',
            (string) ($blog['content'] ?? ''),
            $paragraph
        );

        $description = clean($paragraph[0] ?? '') ?: $title;

        $meta = [
            'title' => $title . ' | 1502 Properties',
            'desc' => mb_substr($description, 0, 200),
            'url' => "$SITE/blog/$slug",
            'img' => abs_img(
                $blog['images'][0] ?? '',
                $SITE,
                $DEFAULT_IMG
            ),
            'type' => 'article',
        ];

        break;
    }
} else {
    foreach (fetch_rows('properties') as $property) {
        $title = (string) ($property['title'] ?? '');

        if ($title === '' || prop_slug($title) !== $slug) {
            continue;
        }

        $price = trim((string) ($property['price'] ?? ''));

        if (
            $price !== '' &&
            !preg_match('/^(₦|Contact)/u', $price)
        ) {
            $price = '₦ ' . $price;
        }

        $description = implode(
            ' | ',
            array_filter([
                $price,
                (string) ($property['location'] ?? ''),
            ])
        );

        $meta = [
            'title' => $title . ' | 1502 Properties',
            'desc' => $description ?: $title,
            'url' => "$SITE/expandPropertyDetails/$slug",
            'img' => abs_img(
                $property['src'][0] ?? '',
                $SITE,
                $DEFAULT_IMG
            ),
            'type' => 'website',
        ];

        break;
    }
}

// Unknown URLs use the normal React HTML shell.
if (!$meta) {
    out($html);
}

// Remove the default page metadata.
$html = preg_replace([
    '#<title>[\s\S]*?</title>#i',
    '#<link\s+rel="canonical"[^>]*>#i',
    '#<meta\s+name="description"[^>]*>#i',
    '#<meta\s+property="og:(?!site_name|locale)[^>]*>#i',
    '#<meta\s+name="twitter:(?:title|description|image|site|card)"[^>]*>#i',
], '', $html) ?? $html;

$title = e($meta['title']);
$description = e($meta['desc']);
$url = e($meta['url']);
$image = e($meta['img']);

$tags = <<<TAGS
<title>$title</title>
<meta name="description" content="$description" />
<link rel="canonical" href="$url" />
<meta property="og:type" content="{$meta['type']}" />
<meta property="og:title" content="$title" />
<meta property="og:description" content="$description" />
<meta property="og:url" content="$url" />
<meta property="og:image" content="$image" />
<meta property="og:image:alt" content="$title" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="$title" />
<meta name="twitter:description" content="$description" />
<meta name="twitter:image" content="$image" />
</head>
TAGS;

out(str_replace('</head>', $tags, $html));
