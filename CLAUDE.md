# Técnica ao Vivo: guia para continuar o desenvolvimento

PWA sem build que conta repetições e avalia a execução pela câmera. Leia antes o `README.md`,
`docs/NOVO-EXERCICIO.md` e `docs/REFERENCIAS.md`. Converse com o usuário em português do Brasil.

## Regras do projeto

- **O repositório é público** (o Pages gratuito exige isso). Não grave aqui nomes, altura, peso, cargas,
  treinos por pessoa, credenciais nem vídeos de pessoas. Perfis e ajustes ficam no `localStorage` do aparelho.
- Nenhum vídeo sai do celular. A CSP `connect-src 'self'` do `index.html` garante isso; não a afrouxe.
- Na dúvida, "não avaliada". Nunca aprovar o que não foi visto, e dizer na tela o que o exercício não permite avaliar (`notSeen`).
- Um módulo por exercício. Pesquisar referências antes de definir limites, registrar em `docs/REFERENCIAS.md`
  o que é da fonte e o que é escolha do app, e dizer o que foi lido só no resumo.
- Não copiar código sem licença.
- Speediance por MCP: só leitura (`saved_workouts`, `saved_workout_detail`). Não alterar treinos nem perfis.

## Testar

- `npm test`: esqueleto sintético, sem câmera. Todo exercício novo precisa de casos bons, de cada defeito e de ponto tapado.
- `ferramentas/manequim.py` gera um vídeo com ângulos conhecidos e `ferramentas/navegador.cjs` passa esse vídeo pelo app com o modelo real.
- O usuário testou no Android dele e o básico funciona. Falta ele confirmar a correção do calcanhar (`Rep.heelRise`) e a troca de lente (`js/camera.js`).

## Binários

`vendor/`, `models/` e os PNG de `icons/` são gerados pela Action `binarios.yml`, que confere `SHA256SUMS`.
Para mudar a versão do MediaPipe: altere a Action, o `SHA256SUMS` e o nome do cache `BIG` em `sw.js`.

## Estado

Prontos: agachamento com barra atrás e terra romeno, ambos em pé e de lado.

## Próximo passo: mais exercícios

Antes de pesquisar, confirme pelo MCP da Speediance os nomes exatos em inglês e o que falta na lista
(Pilates, HIIT, aquecimento, alongamentos). Depois pesquise a execução de cada um e acrescente em partes,
para o usuário testar cada uma no celular. A classificação abaixo é uma previsão, ainda sem pesquisa nem teste.

| Parte | Exercícios | O que falta no núcleo |
|---|---|---|
| 1. Em pé, de lado | Goblet Squat, Dual-Handle Box Squat, Bodyweight Squat, Bulgarian Split Squat, Bent-Over Row, Barbell Curl, Rope Triceps Pushdown, Straight-Arm Pulldown | Ângulos de cotovelo e ombro em `geometry.js`; exigir pontos do braço por exercício em `quality.js`; escolher a perna da frente no búlgaro; repetição que começa subindo |
| 2. De frente | Lateral Raise, Reverse Fly, Face Pull, Lat Pulldown | Vista de frente (hoje `naoLateral` recusa) e medidas dos dois lados |
| 3. Banco e chão | Bench Press, Incline Bench Press, Close-Grip Bench Press, Chest Press, Shoulder Press, Seated Shoulder Press, Hip Thrust, Glute Bridge, Bridge With Leg Extension, Dead Bug, Kneeling Tricep Rope Crunch | Posição inicial definida pelo exercício (hoje `#calibrate` exige a pessoa em pé) |
| 4. Parados | Bodyweight Plank, Pallof Press, Downward Dog, alongamentos de peitoral, tríceps e quadríceps | Modo cronômetro com avaliação de postura |
| 5. Rotação e coluna | Cable External Rotation, Cable Woodchop, Cat & Cow, Shoulder Circles, Hip Circles | Modo guiado, sem nota; a câmera não mede bem rotação nem coluna |

Também previsto:

- Perfis no app (nomes digitados pelo usuário, guardados só no aparelho), cada um com seus treinos e limites.
  `settings.limits` hoje é único; migre sem perder os ajustes já feitos.
- Agrupar a tela inicial por treino, porque a lista simples não serve para uns 40 exercícios.
