<?php
/** Todas as strings dinâmicas são escapadas; somente CSS e logo fixos são recursos confiáveis. */
$date = (new DateTimeImmutable($report['emitido_em']))->format('d/m/Y H:i:s').' UTC';
$period = $report['filtros']['data_inicial'].' a '.$report['filtros']['data_final'].' (UTC)';
?>
<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de Gestão Hidropônica</title>
<style><?= $css ?></style></head><body>
<div class="brand"><img src="<?= $logo ?>" alt="Logotipo Hydroponex"><strong>Hydroponex</strong></div>
<h1>Relatório de Gestão Hidropônica</h1>
<p><strong>Administrador responsável:</strong> <?= report_pdf_value($report['responsavel']['nome']) ?></p>
<p><strong>Período analisado:</strong> <?= report_pdf_escape($period) ?></p>
<p><strong>Emissão:</strong> <?= report_pdf_escape($date) ?></p>
<p><strong>Hortas:</strong> <?= implode('; ',array_map(static fn(array $garden): string => report_pdf_value($garden['nome_atual']).' (#'.(int)$garden['id_horta'].')',$report['hortas'])) ?></p>
<p class="note">Indicadores históricos referem-se aos registros da base no período. Estado atual refere-se à emissão, mesmo quando o período solicitado é passado. Ausência de registros não comprova ausência de ocorrências.</p>
<h2>Resumo executivo consolidado</h2>
<table class="indicator"><thead><tr><th>Indicador e referência temporal</th><th>Resultado</th></tr></thead><tbody>
<?php foreach (report_pdf_summary($report['consolidado'],count($report['hortas'])) as $label=>$value):
foreach (report_pdf_chunks($value) as $index=>$chunk): ?>
<tr><td><?= report_pdf_escape($label.($index?' (continuação)':'')) ?></td><td><?= report_pdf_value($chunk) ?></td></tr>
<?php endforeach; endforeach; ?>
</tbody></table>
<p class="muted">Aprovação indica conclusão registrada no período, não que a tarefa continue concluída na emissão. Reaberturas permanecem nos eventos. Fontes operacionais são separadas para evitar dupla contagem.</p>
<?php if (count($report['hortas'])>1): ?>
<h2>Comparativo entre hortas</h2>
<p>Indicadores atuais e históricos são identificados por linha. Origens e unidades não são somadas.</p>
<?php foreach (array_chunk($report['hortas'],3) as $group): ?>
<table class="comparison"><thead><tr><th>Indicador</th>
<?php foreach ($group as $garden): ?><th><?= report_pdf_value($garden['nome_atual']) ?></th><?php endforeach; ?>
</tr></thead><tbody>
<?php foreach (array_keys(report_pdf_summary($report['consolidado'],count($report['hortas']))) as $label):
if (in_array($label,['Hortas selecionadas','Plantas cadastradas no período','Plantas removidas ou transferidas no período'],true)) continue;
$columns=array_map(static fn(array $garden): array=>report_pdf_chunks(report_pdf_summary($garden,1)[$label]),$group);
for($index=0;$index<max(array_map('count',$columns));$index++): ?>
<tr><td><?= report_pdf_escape($label.($index?' (continuação)':'')) ?></td>
<?php foreach ($columns as $chunks): ?><td><?= report_pdf_value($chunks[$index]??'') ?></td><?php endforeach; ?>
</tr>
<?php endfor; endforeach; ?>
</tbody></table>
<?php endforeach; endif; ?>
<?php foreach ($report['hortas'] as $garden): ?>
<div class="garden">
<h2>Horta #<?= (int)$garden['id_horta'] ?> · <?= report_pdf_value($garden['nome_atual']) ?></h2>
<?php foreach ($garden['categorias'] as $category=>$section): ?>
<h3><?= report_pdf_escape(report_pdf_label($category)) ?></h3>
<?php if (($section['status']??null)==='indisponivel'): ?>
<p class="warning"><?= report_pdf_value($section['motivo']) ?></p>
<?php else: foreach ($section['series'] as $name=>$series): ?>
<p><strong><?= report_pdf_escape(report_pdf_label($name)) ?></strong> · <span class="<?= $series['natureza']==='estado_atual'?'current':'muted' ?>"><?= report_pdf_escape(report_pdf_label($series['natureza'])) ?></span></p>
<?php if ($series['status']==='sem_registros'): ?>
<p class="muted"><?= $series['natureza']==='estado_atual'?'Sem registros no inventário atual.':'Não há registros desta fonte no período.' ?></p>
<?php else: foreach ($series['linhas'] as $index=>$row): ?>
<table class="details"><thead><tr><th>Indicador · grupo <?= $index+1 ?></th><th>Valor</th></tr></thead><tbody>
<?php foreach ($row as $key=>$value): ?>
<tr><td><?= report_pdf_escape(report_pdf_label($key)) ?></td><td><?= report_pdf_value($value) ?></td></tr>
<?php endforeach; ?>
</tbody></table>
<?php if ($name==='leituras' && (int)$row['com_limites']<(int)$row['registros']): ?>
<p class="warning">Há leituras sem limites registrados. Não é possível classificá-las como normais ou em alerta.</p>
<?php endif; if ($name==='leituras' && (int)$row['registros']<2): ?>
<p class="muted">Apenas uma medição neste grupo: a média coincide com o valor e não demonstra tendência temporal.</p>
<?php endif; endforeach; endif; endforeach; endif; endforeach; ?>
</div>
<?php endforeach; ?>
<h2>Observações e limitações</h2>
<?php foreach ($report['notas'] as $note): ?><p class="muted"><?= report_pdf_value($note) ?></p><?php endforeach; ?>
<p class="muted">As categorias não selecionadas não foram consultadas para este documento. Somente valores conhecidos compõem somas; consulte os indicadores de dados conhecidos. Não são feitas projeções para dias sem registros.</p>
</body></html>
