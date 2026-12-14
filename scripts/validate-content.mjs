import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const failures = [];

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  values.forEach((value) => {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  });
  return [...duplicates];
}

function publicPathForAsset(assetPath) {
  return path.join(root, 'public', assetPath.replace(/^\.?\/?/, '').replaceAll('/', path.sep));
}

const worksData = readJson('data/works.json');
const postsData = readJson('data/posts.json');
const works = Object.values(worksData.works).flat();
const posts = postsData.posts;
const workIds = works.map((work) => work.id);
const onlineWorkIds = new Set(works.filter((work) => work.links?.demo).map((work) => work.id));
const postSlugs = posts.map((post) => post.slug);
const knownTags = new Set(postsData.tags.map((tag) => tag.id));

assert(works.length === 26, `项目数量应为 26，当前为 ${works.length}`);
// The explicit catalog size prevents accidental content loss during bulk metadata edits.
assert(posts.length === 60, `文章数量应为 60，当前为 ${posts.length}`);
assert(findDuplicates(workIds).length === 0, `存在重复项目 ID: ${findDuplicates(workIds).join(', ')}`);
assert(findDuplicates(postSlugs).length === 0, `存在重复文章 slug: ${findDuplicates(postSlugs).join(', ')}`);

// A published featured link must resolve to the same catalog entry in both views.
assert(Array.isArray(worksData.featured), '精选作品必须是有序项目 ID 列表');
const featuredIds = Array.isArray(worksData.featured) ? worksData.featured : [];
assert(findDuplicates(featuredIds).length === 0, '精选作品包含重复项目');
for (const id of featuredIds) assert(onlineWorkIds.has(id), `精选作品缺少线上产品地址: ${id}`);
for (const [id, preview] of Object.entries(readJson('data/work-previews.json'))) {
  assert(workIds.includes(id), `预览关联了不存在的项目: ${id}`);
  if (preview.file) assert(fs.existsSync(publicPathForAsset(`/assets/work-previews/${preview.file}`)), `项目预览不存在: ${id}`);
}

for (const work of works) {
  assert(Boolean(work.id && work.title && work.description), `项目缺少必要字段: ${work.id || '(unknown)'}`);
  assert(fs.existsSync(publicPathForAsset(work.thumb)), `项目缩略图不存在: ${work.id} -> ${work.thumb}`);

  for (const [name, url] of Object.entries(work.links || {})) {
    assert(/^https:\/\//.test(url), `项目链接必须使用 https: ${work.id}.${name}`);
    if (name === 'demo') {
      // Public product links use an owned origin so catalog entries can outlast hosting migrations.
      const target = URL.canParse(url) ? new URL(url) : undefined;
      assert(target?.hostname.endsWith('.bbing.xyz') && !target.username && !target.password && !target.port,
        `产品地址必须使用 bbing.xyz 子域名: ${work.id}`);
    }
  }

  for (const slug of work.relatedPosts || []) {
    assert(postSlugs.includes(slug), `项目关联了不存在的文章: ${work.id} -> ${slug}`);
  }
}

for (const post of posts) {
  const markdownPath = path.join(root, 'posts', post.filename);
  assert(Boolean(post.slug && post.title && post.excerpt && post.date), `文章缺少必要字段: ${post.slug || '(unknown)'}`);
  assert(fs.existsSync(markdownPath), `文章正文不存在: ${post.slug} -> ${post.filename}`);
  post.tags.forEach((tag) => assert(knownTags.has(tag), `文章使用未知标签: ${post.slug} -> ${tag}`));

  if (!fs.existsSync(markdownPath)) continue;
  const markdown = fs.readFileSync(markdownPath, 'utf8');
  assert(/^#\s+.+/m.test(markdown), `文章缺少 H1: ${post.filename}`);

  for (const match of markdown.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
    const imageUrl = match[1];
    if (/^https?:\/\//.test(imageUrl)) continue;
    const normalized = imageUrl
      .replace(/^\.\//, '')
      .replace(/^\//, '')
      .replace(/^images\//, 'posts/images/');
    assert(fs.existsSync(path.join(root, 'public', normalized)), `文章图片不存在: ${post.filename} -> ${imageUrl}`);
  }
}

if (failures.length > 0) {
  console.error(`内容校验失败，共 ${failures.length} 项:`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}

console.log(`内容校验通过: ${works.length} 个项目，${posts.length} 篇文章。`);
