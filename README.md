# Técnica ao Vivo

App web (PWA) que conta repetições e avalia a execução pela câmera, ao vivo, com voz e tela em português.
Exercícios avaliados de lado: agachamento com barra atrás, sem carga, goblet, na caixa e com passada,
levantamento terra romeno, remada curvada, rosca direta, tríceps na corda, puxada com braços estendidos,
supino em pé, desenvolvimento sentado, thruster, elevação de quadril no banco e no chão, supino reto, inclinado e
de pegada fechada, puxada alta ajoelhado e sentado, crucifixo inverso, face pull,
abdominal na corda e prancha. De frente: elevação lateral. Os outros entram no treino do dia sem avaliação.

## Publicar no GitHub Pages

1. Crie um repositório e envie **o conteúdo** desta pasta para o ramo `main`.
2. No repositório: Settings → Pages → Source: *Deploy from a branch* → `main`, pasta `/ (root)` → Save.
3. Abra `https://SEU-USUARIO.github.io/NOME-DO-REPO/` no Chrome do Android.
4. Menu do Chrome → *Instalar app*. Espere aparecer "Pronto para usar sem internet" (são cerca de 24 MB).

O arquivo `.nojekyll` é oculto; se ele não subir, não faz mal. Em conta gratuita, o Pages exige repositório público.

## Treino do dia

Ao abrir, escolha quem treina, toque num treino da lista das próximas semanas e comece: os exercícios seguem a ordem da máquina.
A máquina já conta e marca as pausas, por isso a voz só diz as correções, o próximo exercício e quando virar de frente ou de lado.
Depois de posicionar o celular, não é preciso tocar nele. Nos exercícios ainda sem avaliação, os de tempo seguem o
relógio e, nos de repetições, um braço esticado para cima por 2 segundos avisa que terminou.

Os treinos vêm dentro do app, em `dados/treinos.json`, cifrados (AES-GCM, chave derivada por PBKDF2 de um código sorteado),
porque o repositório é público. O código é digitado uma vez em cada celular. Para atualizar: `node ferramentas/gerar-treinos.mjs`
e publicar; os celulares recebem os treinos novos na abertura seguinte. O código e os treinos abertos ficam em `privado/`, que o Git ignora.

## Filmar

- Celular na vertical, a uns 3 m de você, exatamente de lado. Na elevação lateral, de frente: aí bastam cabeça, cotovelos e quadril na imagem.
- A altura não precisa ser exata. O que distorce os ângulos é inclinar o celular: pelos cálculos, a 3 m e com 15° de
  inclinação, o erro chega a uns 4° com o celular a 1 m do chão e a 2,5° a 30 cm. Prefira baixo e pouco inclinado.
- Dos ombros aos pés no quadro. Antes da série o app diz o que está cortado e só começa quando o corpo cabe
  (ou após 30 s de espera).
- **Lente panorâmica:** o app usa o zoom mais aberto da câmera. Se o Chrome mostrar mais de uma lente do mesmo lado,
  aparece o botão *Trocar lente* antes da primeira repetição, e a escolha fica guardada. Alguns celulares não liberam a panorâmica para sites.
- Escolha o lado em que os cabos e o braço da máquina menos tapam ombro, quadril, joelho e tornozelo.
- Roupa que contraste com o fundo ajuda.

## Resultados

- **Boa:** tudo dentro dos limites.
- **No limite:** passou do valor, mas dentro da margem de erro da câmera.
- **Corrigir:** passou da margem. Só a correção mais importante é falada.
- **Não avaliada:** o corpo não foi bem visto. Conta a repetição, mas nunca como certa.

O app recusa uma imagem quando um ponto está pouco visível, quando você não está de lado, quando sai do quadro
ou quando um segmento do corpo "muda de tamanho", sinal de que o modelo adivinhou um ponto tapado.

## Ajustar os limites

Diagnóstico mostra os ângulos ao vivo e tem um controle por limite. Para calibrar, grave uma série que você
considera boa, use *Analisar um vídeo do celular* e compare os ângulos com os limites. O CSV exporta tudo.

## O que já foi testado, e o que falta

- 139 testes automáticos com esqueleto simulado: contagem, cada defeito, pontos tapados, pessoa de frente, enquadramento.
- Modelo real sobre um manequim desenhado com ângulos conhecidos, nos dois exercícios: erros de até uns 5°.
- Modelo real em 10 clipes de agachamento sem carga de pessoas (conjunto UCF101, 240p, não incluídos aqui).
  Nos sete de lado: dois bem avaliados, três contados mas marcados "não avaliada" e dois em que o modelo se perdeu
  e o app avisou. Nos três de frente, nada foi contado. Nenhum "Boa!" com pontos errados.
- Primeiro uso num Android real: funcionou, mas acusava calcanhar levantado sem motivo. Corrigido: agora o tornozelo também precisa subir.
- **Falta testar:** a correção do calcanhar e a troca de lente no celular.

O erro mais comum do modelo foi pôr o quadril à frente do lugar no fundo do agachamento. Isso faz a descida parecer
mais curta do que foi. Se o app pedir "Desça mais" e o vídeo mostrar coxa paralela, afrouxe o limite de amplitude.

## Privacidade

Nenhum vídeo ou imagem é gravado ou enviado. A página tem uma política (`connect-src 'self'`) que faz o próprio
navegador bloquear qualquer envio para outros sites. Isso inclui as métricas de uso que o MediaPipe tenta mandar ao Google.
Preferências ficam só no aparelho.

## Desenvolver

`npm start` abre em `http://localhost:8080`; `npm test` roda os testes (Node 22). Não há etapa de build.

- `js/core/`: medição, qualidade da imagem, contagem e avaliação, sem depender de câmera nem tela
- `js/exercises/`: um arquivo por exercício ([como acrescentar](docs/NOVO-EXERCICIO.md))
- `ferramentas/`: teste com vídeo e o modelo real
- [`docs/REFERENCIAS.md`](docs/REFERENCIAS.md): origem de cada limite

## Licenças de terceiros

O código do app foi escrito para este projeto. São de terceiros apenas o MediaPipe Tasks Vision 1.5.0
(`vendor/mediapipe`, Apache-2.0, com LICENSE e NOTICE) e os modelos Pose Landmarker em `models/`, do Google,
baixados do endereço oficial.
