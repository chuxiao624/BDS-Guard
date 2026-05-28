'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const pkgFetch = require('@yao-pkg/pkg-fetch');
const pkgInfo = require('../package.json');

async function main() {
  const root = path.resolve(__dirname, '..');
  const iconPath = path.join(root, 'assets', 'icon.ico');
  const exePath = path.join(root, 'dist', 'bds-manager.exe');
  const distDir = path.dirname(exePath);
  const webDist = path.join(root, 'frontend', 'dist', 'index.html');

  fs.mkdirSync(distDir, { recursive: true });

  if (!fs.existsSync(webDist)) {
    console.log('[build] 前端未构建，运行 vite build…');
    const fr = spawnSync('npm', ['run', 'build'], {
      cwd: path.join(root, 'frontend'),
      stdio: 'inherit',
      shell: true,
    });
    if (fr.status !== 0) {
      console.error('[build] 前端构建失败 (exit ' + fr.status + ')');
      process.exit(fr.status || 1);
    }
  }
  if (!fs.existsSync(webDist)) {
    console.error('[build] 找不到 frontend/dist/index.html，无法继续');
    process.exit(1);
  }


  console.log('[build] 准备 Node 模板…');
  const cachedTemplate = await pkgFetch.need({
    nodeRange: 'node22',
    platform: 'win',
    arch: 'x64',
  });
  console.log('[build] 模板: ' + cachedTemplate);


  let useTemplate = cachedTemplate;
  if (fs.existsSync(iconPath)) {
    const sidecar = path.join(distDir, '.template-node.exe');
    patchTemplate(cachedTemplate, sidecar, iconPath, pkgInfo.version);
    useTemplate = sidecar;
    console.log('[build] 已生成带图标的临时模板');
  } else {
    console.log('[build] 未发现 assets/icon.ico，使用默认图标');
  }


  const pkgArgs = [
    'pkg', '.',
    '--targets', 'node22-win-x64',
    '--output', 'dist/bds-manager.exe',
    '--compress', 'GZip',
  ];
  console.log('[build] running pkg…');
  const r = spawnSync('npx', pkgArgs, {
    cwd: root,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, PKG_NODE_PATH: useTemplate },
  });
  if (r.status !== 0) {
    console.error('[build] pkg 失败 (exit ' + r.status + ')');
    process.exit(r.status || 1);
  }


  if (useTemplate !== cachedTemplate) {
    try { fs.unlinkSync(useTemplate); } catch (_) { /* ignore */ }
  }
  console.log('[build] 完成 → ' + exePath);
}

function patchTemplate(srcPath, dstPath, iconPath, version) {
  console.log('[build] 嵌入图标和版本信息…');
  const ResEdit = require('resedit');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(srcPath));
  const res = ResEdit.NtExecutableResource.from(exe);


  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries, 1, 1033, iconFile.icons.map((i) => i.data)
  );


  const verParts = version.split('.').map((n) => parseInt(n, 10) || 0);
  while (verParts.length < 4) verParts.push(0);
  const vi = ResEdit.Resource.VersionInfo.createEmpty();
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      ProductName: 'BDS Guard',
      FileDescription: 'Minecraft Bedrock Server Watchdog',
      CompanyName: 'BDS Guard',
      FileVersion: version,
      ProductVersion: version,
      OriginalFilename: 'BDS-Guard.exe',
      InternalName: 'BDS-Guard',
    }
  );
  vi.setFileVersion(...verParts);
  vi.setProductVersion(...verParts);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);

  fs.writeFileSync(dstPath, Buffer.from(exe.generate()));
}

main().catch((e) => {
  console.error('[build] 错误:', e.message);
  process.exit(1);
});
