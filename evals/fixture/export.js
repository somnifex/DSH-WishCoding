export function exportCsv(rows) {
  return ['id,name', ...rows.map(({ id, name }) => [id, name].join(','))].join('\n');
}
