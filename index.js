import { registerRootComponent } from "expo";

import App from "./App";

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// npm run generate:synonyms    # Regenerar sinónimos após alterar o dicionário
// npm run test:translations    # 63 testes de regras fixas
// npm run test:translations:generate   # Gerar 100 casos por categoria (12 categorias)
// npm run test:translations:categories # Relatório de precisão por categoria
// npm run test:translations:add-case   # Adicionar caso reportado manualmente
// npm run validate:dictionary  # Validar exemplos do dicionário

//Quando tiveres frases erradas, regista-as com:

// npm run test:translations:add-case -- --category verbos_cotidiano --input "..." --expected "..."
