# Firestore Structure

Este e o mapa inicial usado pelo app. O conteudo em crioulo ainda pode ficar como placeholder ate ser substituido por dados reais.

## users/{uid}

- `uid`: id do Firebase Auth
- `nome`: nome escolhido no onboarding
- `foto`: URI local temporaria da foto escolhida
- `objetivo`: id do objetivo escolhido
- `objetivoLabel`: texto do objetivo
- `nivel`: nivel atual
- `loginTipo`: `anonimo`
- `criadoEm`: data ISO
- `updatedAt`: data ISO

## progress/{uid}

- `xp`: XP total
- `streak`: dias seguidos
- `dailyCompletedLessons`: licoes concluidas hoje
- `dailyGoalLessons`: meta diaria
- `completedLessons`: ids das licoes concluidas
- `favoriteWords`: ids das palavras favoritas
- `lastActiveAt`: data ISO

## lessons/{lessonId}

- `id`
- `title`
- `description`
- `status`
- `xp`
- `progress`
- `icon`
- `color`
- `blocks`: lista de blocos exibidos na tela da licao
- `order`

Exemplo de bloco:

```json
{
  "type": "phrase",
  "title": "Cumprimento",
  "forro": "Ola",
  "portuguese": "Ola"
}
```

Tambem pode ser:

```json
{
  "type": "tip",
  "title": "Nota",
  "text": "Texto curto de explicacao."
}
```

## alphabet/{letterId}

- `id`
- `letter`
- `pronunciation`
- `example`
- `order`

## vocabularyCategories/{categoryId}

- `id`
- `label`
- `icon`
- `order`

## vocabularyWords/{wordId}

- `id`
- `portuguese`
- `forro`
- `category`
- `favorite`
- `order`

## appMeta/contentSeed

Documento interno para saber se o app ja criou o conteudo placeholder inicial.

- `version`
- `source`
- `seededAt`
