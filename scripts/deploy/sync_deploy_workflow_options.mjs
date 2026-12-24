#!/usr/bin/env node
/**
 * 根据 apps 下各子应用（含 package.json 的目录）同步 workflow 里
 * workflow_dispatch.inputs.scope.options（GitHub 下拉只能是静态 YAML，故用生成 + 提交实现「动态」）。
 *
 * 用法：
 *   node scripts/deploy/sync_deploy_workflow_options.mjs          # 写回文件
 *   node scripts/deploy/sync_deploy_workflow_options.mjs --check # 仅校验（CI / PR）
 */
import fs from 'node:fs';
import path from 'node:path';
import { listWorkspaceAppNames, REPO_ROOT } from './repo_apps.mjs';

const WORKFLOWS = [
  {
    path: path.join(REPO_ROOT, '.github/workflows/deploy.yml'),
    begin: '# deploy-workflow-options:begin',
    end: '# deploy-workflow-options:end',
    names: () => ['all', ...listWorkspaceAppNames()],
  },
  {
    path: path.join(REPO_ROOT, '.github/workflows/console-docker.yml'),
    begin: '# console-docker-options:begin',
    end: '# console-docker-options:end',
    names: () => ['all', 'gateway', ...listWorkspaceAppNames()],
  },
];

function buildOptionsBlock(workflow) {
  const indent = '          ';
  const names = workflow.names();
  return [`${indent}${workflow.begin}`, ...names.map((n) => `${indent}- ${n}`), `${indent}${workflow.end}`].join(
    '\n',
  );
}

function injectIntoWorkflow(workflow, content) {
  const lines = content.split(/\r?\n/);
  let iBegin = lines.findIndex((l) => l.includes(workflow.begin));
  let iEnd = lines.findIndex((l) => l.includes(workflow.end));

  if (iBegin === -1 || iEnd === -1 || iEnd <= iBegin) {
    console.error(
      `❌ 未在 ${path.relative(REPO_ROOT, workflow.path)} 中找到成对的 ${workflow.begin} / ${workflow.end} 标记，请检查工作流文件。`,
    );
    process.exit(1);
  }

  const before = lines.slice(0, iBegin);
  const after = lines.slice(iEnd + 1);
  const blockLines = buildOptionsBlock(workflow).split('\n');
  return [...before, ...blockLines, ...after].join('\n');
}

const checkOnly = process.argv.includes('--check');
let dirty = false;

for (const workflow of WORKFLOWS) {
  const raw = fs.readFileSync(workflow.path, 'utf8');
  const next = injectIntoWorkflow(workflow, raw);
  const rel = path.relative(REPO_ROOT, workflow.path);

  if (checkOnly) {
    if (next !== raw) {
      console.error(`❌ ${rel} 中 scope.options 与当前 apps/console/* 不一致。请运行：`);
      console.error('   pnpm run deploy:sync-workflow-options');
      process.exit(1);
    }
    console.log(`✅ ${rel} 中 scope.options 已与 apps/console/* 同步`);
    continue;
  }

  if (next === raw) {
    console.log(`✅ ${rel} 无需更新（已同步）`);
    continue;
  }

  fs.writeFileSync(workflow.path, next, 'utf8');
  dirty = true;
  console.log(`✅ 已更新 ${rel}（scope.options ← apps/console/*）`);
}

if (!checkOnly && !dirty) process.exit(0);
