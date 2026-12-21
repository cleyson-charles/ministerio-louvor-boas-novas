# Ministério de Louvor Boas Novas

Site de retrospectiva independente para a Igreja Batista Boas Novas. Identidade visual azul-marinho, azul profundo, dourado e champagne. Estrutura preparada para receber as mídias posteriormente.

## Pastas para envio das mídias

- `assets/images/` — coloque aqui as fotos (JPG, PNG ou WebP).
- `assets/videos/` — coloque aqui os vídeos (preferencialmente MP4/H.264).
- `assets/audio/` — coloque aqui a música de fundo (MP3 ou M4A). Nome inicial previsto: `musica-fundo.mp3`.

## Como cadastrar a sequência

Abra `assets/manifest.json`. Cada mídia deve ser cadastrada em `items`, na ordem em que deve aparecer. Exemplo:

```json
{
  "music": "assets/audio/musica-fundo.mp3",
  "photoDuration": 5600,
  "musicVolume": 0.68,
  "videoMusicVolume": 0.16,
  "items": [
    { "type": "photo", "src": "assets/images/foto-01.jpg", "caption": "Nosso primeiro encontro" },
    { "type": "video", "src": "assets/videos/video-01.mp4", "caption": "Um momento especial" }
  ]
}
```

`photoDuration` é o tempo de cada foto em milissegundos. `musicVolume` e `videoMusicVolume` vão de 0 a 1. Durante vídeos, a música de fundo é reduzida automaticamente; o áudio original do vídeo permanece ativo. A sequência avança após o fim do vídeo.

## Recursos

- Tela inicial e introdução narrativa sobre união, cuidado, liderança e pertencimento.
- Galeria de fotos e vídeos com controles anterior, reproduzir/pausar e próximo.
- Barra de progresso e contador.
- Música de fundo iniciada após interação do visitante.
- Redução automática da música durante vídeos.
- Tela de encerramento e botão para recomeçar.
- Layout adaptado para celular e computador.

## Publicação

Projeto estático preparado para GitHub Pages. Este repositório é independente. Não reutilize nem altere o repositório Brasa Viva ou qualquer outro projeto.
