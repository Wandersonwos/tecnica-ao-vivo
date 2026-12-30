# Acrescentar um exercício

1. Copie `js/exercises/terra-romeno.js` com outro nome.
2. Mude os campos abaixo.
3. Importe o arquivo em `js/exercises/index.js` e ponha-o na lista.
4. Rode `npm test`: um teste confere se o módulo tem tudo.

| Campo | Para quê |
|---|---|
| `id`, `name`, `short` | Identificação. Não mude o `id` depois: os limites ajustados são guardados por ele. |
| `machine` | Nome em inglês na máquina, igual ao da Speediance. Vários nomes: separe com ` · `. É por ele que o treino do dia acha o módulo. |
| `spoken` | Opcional. Nome curto para a voz, se `name` for longo. |
| `notSeen` | O que a câmera de lado não consegue avaliar neste exercício. |
| `signal(m)` | Ângulo que **cresce** na descida. É com ele que se conta. |
| `reps` | `start`: começou. `end`: voltou. `minRange`: menos que isto não conta. Em graus acima da posição em pé. |
| `limits` | Cada limite vira um controle no diagnóstico, com `label`, `unit`, `default`, `min`, `max`, `step` e `why`. |
| `progress(m, L)` | 0 no início, 1 na amplitude pedida. Alimenta a barra e o toque sonoro. |
| `checks` | Critérios, em ordem de prioridade: só a primeira correção é falada. |
| `setup` | Dicas de posição. |

Medidas em `m`: `kneeFlexion`, `hipFlexion`, `trunk`, `tibia`, `thigh`, `heelRise` (definidas em `js/core/geometry.js`).

Agachamentos: os critérios comuns estão em `js/core/agachar.js`. Com passada, use `split: true` (mede a perna da frente),
`startPose` (posição inicial) e `startReason` (aviso, definido em `REASONS`).

Braços: os critérios comuns estão em `js/core/bracos.js`. `points` diz quais pontos precisam aparecer, `rigid` quais
segmentos não podem mudar de tamanho, `pullsUp: true` troca descida por subida nos textos e `counts(rep)` recusa
movimentos parecidos que não são repetição. Para o valor inicial use `rep.atRest`; `rep.atStart` já inclui parte do movimento.

Empurrar: `js/core/empurrar.js`, com `reach` e `lift` (mão em % da coxa). Quadril, deitado ou no banco: `js/core/ponte.js`.
`words` troca os nomes das fases, `reps.keep` guarda os segundos anteriores para `rep.untilPeak` (movimentos em duas partes)
e `overhead` é obrigatório se os braços ficam no alto (`'carga'` no fim do movimento, `'descanso'` entre repetições): sem ele, segurar a carga parece o sinal de "terminei".

Supinos: `js/core/supino.js`, contados por `elbowLift`, porque deitado o punho aparece mal. Puxadas altas: `js/core/puxada-alta.js`.
Ajoelhado, use `facing: facingKneeling`. Os testes sintéticos não mostram os desvios do modelo: passe sempre o manequim.

Braço que abre para a câmera: meça a altura da mão (`lift`), não o ângulo. Só serve se o manequim confirmar: na elevação lateral falhou.
Se os braços ficam esticados no alto em algum momento, use `overhead`, senão o app entende "terminei".

Parados (`js/core/postura.js`): use `hold: { inPose }` no lugar de `signal`, `reps` e `progress`; os `checks` recebem as medidas do instante.
`visibility: { ponto: valor }` aceita menos confiança num ponto que o manequim mostrou estar certo.
De frente (`js/core/frente.js`): `view: 'frente'`, com as medidas `abdL`, `abdR`, `abd`, `uneven` e `lean`. Pernas e mãos podem ficar fora da imagem.
Com `points` incluindo o punho, há também `hand` e `elbow` do braço mais alto. `rigid` diz o que não pode encurtar.
Uma perna de cada vez, deitado ou de quatro (`js/core/pernas.js`): espalhe `...legView(90)` ou `...legView(-90)`; as medidas são da perna que se move.
`legView(null)`: a perna que se move é a mais esticada (ponte); `bend` diz se o quadril caiu.
Deitado de lado, com a frente para a câmera (`js/core/deitado.js`): `...lyingView`, com `points` (lado de cima) e `low` (lado de baixo). No manequim, `manequim.py lado`.
`perCount: 2` evita encerrar a série na metade se a máquina contar o par. `manequim.py corpo` move cada membro sozinho.
Unidade `%`: o valor já vem em porcentagem (45 = 45%).

Para testar com o modelo real, gere poses livres com `ferramentas/manequim.py seq`. Um navegador em segundo plano entrega
cerca de 1 imagem por segundo: passe o vídeo quadro a quadro.

Todo nome da máquina que ainda não tem módulo precisa de tradução em `js/nomes.js`.

Cada critério devolve `atMost(valor, limite, margem)` ou `atLeast(...)`. A repetição oferece
`rep.atBottom('trunk')`, `rep.max('trunk')`, `rep.min('trunk')`, `rep.descent`, `rep.pause`, `rep.ascent` e `rep.total`.
Valor não visto vira "não avaliado" e impede o "Boa!", a menos que o critério tenha `optional: true`.

**Limitação:** a calibração pede a pessoa em pé e de lado, com ombro, quadril, joelho e tornozelo visíveis.
Remada curvada e desenvolvimento em pé encaixam, mas o ângulo do cotovelo precisa ser acrescentado em `geometry.js`.
Supino e exercícios sentados pedem mudar a calibração em `js/core/session.js`.
