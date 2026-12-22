import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

// Grafana's dashboard importer substitutes the selected data source for this input.
const input = {
  name: 'DS_PROMETHEUS',
  label: 'Grafana Cloud Metrics',
  type: 'datasource',
  pluginId: 'prometheus',
  pluginName: 'Prometheus',
};

await mkdir('dist', { recursive: true });
for (const file of await readdir('dashboards')) {
  if (!file.endsWith('.json')) continue;
  const dashboard = JSON.parse(await readFile('dashboards/' + file, 'utf8'));
  dashboard.__inputs = [input];
  for (const panel of dashboard.panels) {
    for (const item of [panel, ...panel.targets]) {
      if (item.datasource.uid !== 'teamflow-prometheus') {
        throw new Error('Unexpected data source in ' + file);
      }
      item.datasource.uid = '${DS_PROMETHEUS}';
    }
  }
  await writeFile('dist/' + file, JSON.stringify(dashboard, null, 2) + '\n');
  console.log('Exported infrastructure/grafana/dist/' + file);
}
