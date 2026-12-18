// gerar-skills.mjs: lê a pasta skill/ e grava app/js/skills-lista.js, a lista que aparece em "Faça na sua cidade".
// Uso: node app/js/gerar-skills.mjs     A trava de skill/ferramentas/conferir.mjs reprova a lista velha.
//   para quê  = a primeira frase de cada arquivo       quando = a linha dela na tabela de skill/SKILL.md
//   skill de terceiro: escreva no arquivo dela "> Criador: Nome · https://github.com/…". O nome sai em verde, com o link.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const limpa = (t) => t.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
const frase = (t) => limpa(t).match(/^.*?[.!?](?=\s|$)/)?.[0] || limpa(t);

export function lista(raiz) {
  const pasta = join(raiz, 'skill', 'subskills'), skill = readFileSync(join(raiz, 'skill', 'SKILL.md'), 'utf8'), quando = {};
  for (const l of skill.split('\n').filter((x) => x.startsWith('|'))) for (const m of l.matchAll(/subskills\/([a-z-]+)\.md/g)) quando[m[1]] = limpa(l.split('|')[1]).replace(/\.?$/, '.');
  const criador = (t) => { const m = t.match(/^> Criador: (.+?) · (https:\/\/github\.com\/\S+)/m); return m ? { nome: m[1], url: m[2] } : null; };
  const principal = skill.match(/^name: (.+)$/m)[1], desc = skill.match(/^description: (.+)$/m)[1];
  return [{ nome: principal, principal: true, para: frase(desc), quando: limpa(desc.match(/Use quando (.+?)\.?$/)?.[0] || '').replace(/\.?$/, '.'), criador: criador(skill) },
    ...readdirSync(pasta).filter((n) => n.endsWith('.md')).sort().map((n) => { const t = readFileSync(join(pasta, n), 'utf8'), id = n.slice(0, -3); return { nome: id, para: frase(t.split('\n').find((l) => l.trim() && !/^[#>]/.test(l)) || ''), quando: quando[id] || '', criador: criador(t) }; })];
}
export const texto = (raiz) => `// Gerado por gerar-skills.mjs a partir da pasta skill/. Não editar à mão.\nexport const SKILLS = ${JSON.stringify(lista(raiz), null, 1)};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  writeFileSync(join(raiz, 'app', 'js', 'skills-lista.js'), texto(raiz));
  for (const s of lista(raiz)) console.log(`${s.nome} | ${s.para} | ${s.quando}`);
}
