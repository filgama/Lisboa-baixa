# Preia-Mar: plano de jogo, arquitetura e imagem

> **Estado, 25 de dezembro de 2026:** os 12 capítulos estão feitos em `src/story/`. A lancha vem ao elevador, joga-se com Inês e as vozes ficam em texto. Falta medir a fluidez num telemóvel e numa placa gráfica reais e pôr pessoas a testar a viragem dos cofres e o tiro dos telhados. As lojas da Rua do Ouro têm montras, não interiores.

A história transforma-se em 12 capítulos curtos, passados em 12 lugares da Baixa, cada um com arquitetura, luz e nível de água próprios. A noite é uma só. O jogador só percebe isso quando Tomás queima a mão.

**Recomendação:** construir primeiro a abertura no Elevador de Santa Justa e o corte para o Cais das Colunas. São cerca de cinco minutos de jogo que provam o que é difícil: a cabina em movimento, a água, o relógio e o corte entre tempos.

Neste documento, os factos sobre os lugares têm fonte no fim. As alturas das ruas vêm dos dados do jogo. O que é inventado está assinalado como **ficção**.

## O que mudo na história para a máquina bater certo

A estrutura mantém-se: três tempos, a solda quente, a armadilha acústica, a válvula, as 04:17. Seis pontos contradiziam-se.

| No texto original | Problema | Proposta |
| --- | --- | --- |
| Inês está "uma hora à frente" e Tomás chega "segundos depois" | Uma solda não fica quente uma hora | Inês vai **dois minutos** à frente nos cofres: solda às 03:41, Tomás toca às 03:43 |
| O elevador começa às 04:11 e chega ao passadiço às 04:11 | Não sobram os seis minutos | Arranca às 04:11, encrava duas vezes e chega às 04:14. A nave fica com três minutos |
| O tiro no telhado salva Inês antes de ela descer | A linha dela só começa às 03:17 | O tiro é às **02:52**. Inês desce às 03:05 e o seu capítulo abre às 03:17, já em baixo |
| A Baixa está inundada e o metro ainda se atravessa | O metro seria o primeiro a encher | As barreiras da quarentena seguram o rio até às **03:47** (**ficção**). Até lá, a água está *mais alta do que a rua*, do outro lado do muro |
| O Incinerator aparece na nave, mas já está quente no elevador | A pista chega antes da arma | Tomás encontra-o no átrio do elevador, às 04:08, e gasta metade do depósito na subida |
| 90 segundos para ir do Carmo à lancha no Cais das Colunas | São 716 m em linha reta, com as ruas submersas | O rio traz a lancha. Solta-se do Cais no início e às 04:17 bate **na base do elevador**. Os 90 segundos são a descida da torre |

Duas ideias saem destas correções:

- **As pistolas são um par.** Tomás e Inês têm M1911-S gémeas, herdadas do pai, uma com cachas claras e outra com cachas escuras. Quando a dela cai na soleira, o jogador reconhece-a.
- **O jogo nunca mente.** Os capítulos de Inês não dizem "há quatro anos". Dizem só "O Subsolo, 60 minutos". O vidro do relógio dela está partido e a gravação que Tomás ouve é mesmo de há quatro anos. A conclusão errada é do jogador.

## A noite, hora a hora

![As três linhas de tempo e os pontos em que se cruzam](preia-mar/tempo.svg)

A maré demora cerca de seis horas a subir. Por isso a história começa em **baixa-mar**, com os últimos degraus do Cais à vista, e acaba em **preia-mar**. O jogo não corre em tempo real: o relógio avança por capítulo. As exceções são os seis minutos do Ferro e os 90 segundos finais.

| Cap. | Hora | Linha | Lugar | O que acontece | Corta para |
| --- | --- | --- | --- | --- | --- |
| 1 | 04:11 | Ferro | Elevador | A cabina sobe, a luz pisca, sombras trepam a grade | A lâmpada apaga-se e um relâmpago abre o Cais |
| 2 | 22:17 | Água | Cais das Colunas | Tomás chega de lancha e ouve o rádio de Inês | A corrente da lancha cede e a de uma comporta estica |
| 3 | 23:40 | Água | Terreiro do Paço e Arco | Subida à Sala do Relógio, primeira vista da cidade | O pêndulo passa a ser a lanterna de Inês |
| 4 | 03:17 | Subsolo | Galerias Romanas | Inês, com água pela cintura, monta a primeira carga | Uma gota cai do teto e bate na cabina |
| 5 | 04:12 | Ferro | Elevador | Mesma subida, novo pormenor: a queimadura na luva | A grade do elevador passa a ser uma gaiola pombalina |
| 6 | 01:10 | Água | Interior pombalino | Um prédio atravessado por dentro, com portas trancadas do outro lado | O feixe sai por uma claraboia |
| 7 | 02:52 | Água | Telhados | Hunter-06. Um vulto no nevoeiro, um tiro, salva alguém | O eco do tiro, ouvido por baixo do chão |
| 8 | 03:28 | Subsolo | Estacaria | Inês tranca três portas para se proteger | A tranca a cair, vista do outro lado |
| 9 | 03:20 | Água | Metro Baixa-Chiado | A saída do Chiado está soldada. Só resta descer | Escuro total |
| 10 | 03:41 | Os dois | Cofres | **A viragem**: solda, pistola, palma queimada | Silêncio de dois segundos. As barreiras cedem |
| 11 | 03:47 | Água e Ferro | Rua do Ouro e elevador | Fuga à frente do rio até à cabina do capítulo 1 | A subida, agora inteira |
| 12 | 04:14 | Todos | Nave do Carmo | O Hospedeiro, a válvula, a escolha | 04:17 |

A mesma chapa, a mesma gota ou o mesmo som ligam os dois lados de cada corte. É isso que faz a montagem parecer um mecanismo.

## A água é a planta do jogo

![Corte do Cais das Colunas ao Carmo, com o rio às várias horas](preia-mar/corte.svg)

O chão sobe só 4 m entre o Terreiro do Paço (4,0 m) e o Rossio (8,4 m). O Largo do Carmo está a 41,7 m. O elevador vence cerca de 32 m a partir dos 7,5 m da Rua de Santa Justa, ou seja, chega aos 40 m. A história bate certo com o terreno.

| Hora | Rio, em altura do jogo | O que se vê |
| --- | --- | --- |
| 22:17 | 0,0 m | Degraus com limos, lodo, a base das colunas a descoberto |
| 00:17 | 1,9 m | As colunas perdem a base |
| 01:17 | 3,8 m | O rio chega à borda da praça e encosta às barreiras |
| 02:17 | 5,7 m | Visto dos telhados, o Tejo está acima da rua |
| 03:17 | 7,1 m | As barreiras vergam e jorram pelas juntas |
| 03:47 | 7,5 m | **Rutura**: a água sobe a Rua Augusta e a Rua do Ouro |
| 04:17 | 7,6 m | Pé do elevador debaixo de água. O Rossio fica seco |

A subida de 7,6 m é **ficção**. É maior do que uma maré viva real e soma tempestade, chuva e uma barragem improvisada.

**Regras de jogo**

- Até ao tornozelo, a água faz barulho. Até ao joelho, abranda e apaga pegadas. Até à cintura, não se corre nem se usa a caçadeira. Acima do peito, só se nada, sem armas.
- A água leva objetos: caixotes, o contentor que serve de abrigo, a lancha.
- Cada parede guarda uma **linha de maré** com lodo e espuma. O jogador lê ali quanto falta.
- Trancar uma porta como Inês muda o caminho de Tomás. As três portas do capítulo 8 aparecem fechadas nos capítulos 9 e 10, com a marca que o jogador lá deixou.

## Os lugares

Cada lugar tem uma silhueta que se reconhece em contraluz, um material dominante, uma luz e uma imagem que fica na memória.

### Cais das Colunas

- **Arquitetura:** degraus de lioz a entrar no rio e dois pilares. Já existe no jogo; falta esculpir os degraus, as argolas e o lodo.
- **Elementos novos:** algas e cracas até à linha da preia-mar, amarras, boias da quarentena, um cacilheiro encalhado de lado com as luzes de emergência acesas.
- **Luz:** só relâmpagos e o farolim vermelho da lancha.
- **Imagem:** as duas colunas como porta de entrada no jogo. No último plano, só se veem os topos.

### Terreiro do Paço e arcadas

- **Arquitetura:** a arcada em perspetiva repetida, D. José I ao centro, o Arco ao fundo.
- **Elementos novos:** campo de triagem abandonado sob as arcadas, com macas, tendas e cadeiras em fila. A barreira da quarentena fecha a frente de rio com aço e sacos de areia. Fita amarela por todo o lado: é a que Tomás leva presa à mochila.
- **Luz:** projetores de obra caídos, a varrer a água.
- **Imagem:** a sombra do cavalo de D. José projetada em toda a fachada por um relâmpago.

### Arco da Rua Augusta e Sala do Relógio

- **Arquitetura:** elevador interior, escada em espiral estreita, a sala atrás do mostrador e o terraço.
- **Elementos novos:** engrenagens de latão à escala da sala, pêndulo, pesos, o mostrador translúcido visto por trás.
- **Mecânica:** o relógio mostra sempre a hora real da história. É a prova que o jogador atento pode usar contra a ideia do flashback.
- **Imagem:** Tomás em silhueta contra o mostrador, com os ponteiros a passar-lhe pelo corpo.

### Rua Augusta, Rua do Ouro e malha pombalina

- **Arquitetura:** a que o jogo já tem: fachadas repetidas, varandas de ferro, cantarias, calçada.
- **Elementos novos:** interiores visíveis no rés do chão, com alfaiataria, ourivesaria, farmácia e café. Calçada levantada a mostrar areia, cabos do elétrico caídos, toldos a pingar, letreiros em português da época de cada loja.
- **Desenho da calçada:** o padrão de ondas parte-se e as pedras pretas foram rearranjadas em setas. Parece uma facção hostil. Foi Inês.
- **Imagem:** o rio a entrar pela rua com um elétrico amarelo a boiar à frente.

### Interior pombalino

- **Arquitetura:** a **gaiola**, a estrutura de madeira em cruz dentro das paredes, que se vê onde o estuque caiu. Escada de caixa estreita, tetos de masseira, azulejo de padrão no patamar, alcovas interiores.
- **Elementos novos:** o fungo segue as diagonais da gaiola como uma trepadeira segue uma treliça. Vida interrompida: mesa posta, estendal, televisão ligada sem emissão.
- **Mecânica:** atravessar paredes de estuque com o machado, entre madeiras.
- **Imagem:** um corte vertical do prédio, com a câmara a subir por fora de quatro pisos esventrados.

### Telhados

- **Arquitetura:** telha de canudo, mansardas, claraboias e as **paredes corta-fogo** que sobem acima dos telhados. São a cobertura natural de um atirador.
- **Elementos novos:** antenas, depósitos, pombais, roupa, tábuas a ligar prédios, painéis solares partidos.
- **Luz:** nevoeiro iluminado por baixo, onde os vultos são recortes.
- **Imagem:** de um lado, o Castelo. Do outro, o Tejo acima do nível da rua.

### Galerias Romanas

- **Arquitetura:** corredores abobadados de silhar romano, arcos baixos, celas laterais. São reais, estão normalmente inundadas e entra-se por um alçapão na Rua da Conceição.
- **Elementos novos:** reflexo da abóbada na água parada, ex-votos e velas, o ninho central preso aos arcos como um lustre.
- **Luz:** uma só fonte, a lanterna de Inês, duplicada pela água.
- **Imagem:** o arco e o seu reflexo formam um olho. Os esporos caem para cima, no reflexo.

### Estacaria

- **Arquitetura:** a floresta de estacas de pinho verde que sustenta a Baixa, visível hoje no Banco de Portugal. Aqui percorre-se por entre elas (**ficção**, na realidade estão enterradas).
- **Elementos novos:** estacas a ranger e a rachar quando a carga da água muda, raízes de fungo a substituir a madeira podre.
- **Som:** é daqui que vêm os rangidos graves que o jogo usa como aviso.
- **Imagem:** colunas negras até perder de vista, com um brilho de maçarico ao fundo.

### Cofres

- **Arquitetura:** a referência é a **Sala dos Cofres** do antigo Banco Nacional Ultramarino, hoje MUDE, desenhada em 1964. Tem compartimentos numerados com duas fechaduras do chão ao teto, escada para os de cima e cubículos intactos. A história pede a Rua do Ouro, por isso crio ali um banco inventado com esta linguagem.
- **Elementos novos:** centenas de portinholas abertas, joias e papéis a flutuar, mármore, latão, a porta redonda blindada.
- **Mecânica:** espaço para a Bruiser, com corredores curtos e reflexos que enganam.
- **Imagem:** a linha da solda a passar de branco a laranja e a vermelho. É o relógio da viragem.

### Estação Baixa-Chiado

- **Arquitetura:** abóbada de azulejo branco de Siza Vieira, escadas rolantes longuíssimas, cerca de 45 m de profundidade.
- **Porque é o centro do labirinto:** a estação liga mesmo a Baixa ao Chiado. Seria o caminho lógico para o Carmo. Inês soldou essa saída.
- **Elementos novos:** azulejo branco com marcas de giz, publicidade parada em quatro anos atrás, uma composição parada com as portas abertas, água a descer os degraus como uma cascata.
- **Som:** os Gritadores são cegos e o azulejo devolve tudo. Recarregar aqui é uma decisão.
- **Imagem:** a escada rolante vista de cima, com a luz a ser apagada degrau a degrau.

### Elevador de Santa Justa

- **Arquitetura:** torre de ferro neogótica de 1902, com duas cabinas de madeira e latão, rendilhado, casa das máquinas e passadiço.
- **Elementos novos:** modelo próprio com arcos ogivais em relevo, espelhos manchados, banco corrido, manípulo e chapa do fabricante. A segunda cabina desce quando a de Tomás sobe. No capítulo 11 percebe-se que foi Inês quem a usou.
- **Três passagens, três leituras:** o cano quente no capítulo 1, a queimadura na luva no 5, a fita e a pistola que falta no 11. Cada regresso mostra a mesma cena com a câmara noutro sítio.
- **Imagem:** a cabina iluminada a subir sozinha numa cidade às escuras.

### Convento do Carmo

- **Arquitetura:** a nave gótica sem teto desde 1755, com os arcos nus contra o céu. Dentro há museu: túmulos, lápides e pedra solta.
- **Elementos novos:** o Hospedeiro cresce nos arcos e ocupa o lugar da abóbada que falta. A armadilha acústica de Inês usa sirenes, colunas de som e cabos presos à pedra.
- **Combate:** cada pilar destruído abre um arco e deixa entrar chuva, que apaga o fogo. O jogador escolhe entre abrigo e chamas.
- **Imagem:** um relâmpago por trás dos arcos mostra que uma das nervuras respira.

## Motivos que se repetem

| Motivo | Primeira leitura | Segunda leitura |
| --- | --- | --- |
| Marcas de giz nos azulejos | Território inimigo | Avisos de Inês: onde é seguro, onde há carga, para onde sobe a água |
| Portas trancadas por dentro | Alguém nos caça | Fui eu que as tranquei |
| Tiros limpos de grosso calibre | Um atirador hostil | Foi o próprio Tomás, no telhado |
| Fita amarela | Sinal da quarentena | O caminho que ele abriu à força |
| Relógios | Decoração | Todos marcam a mesma noite |
| Azulejo figurado de um naufrágio | História de Lisboa | O final do jogo, em painéis incompletos |

**Código do giz:** quatro sinais apenas, para o jogador os aprender: círculo (carga), onda (vai inundar), traço duplo (trancado) e seta partida (não sigas). No capítulo 9 já os lê sem ajuda.

## Cor, luz e câmara

| Linha | Cor | Luz | Câmara |
| --- | --- | --- | --- |
| A Água | Verde-Tejo e cinza de chuva | Relâmpagos, lanterna, reflexos no chão | Larga, com horizonte |
| O Subsolo | Ocre, latão e negro | Uma fonte só, sempre na mão | Muito perto, teto baixo |
| O Ferro | Amarelo de lâmpada e ferro preto | Lâmpada que pisca | Presa à cabina |
| A Nave | As três juntas | Fogo por baixo, relâmpago por cima | Abre pela primeira vez |

- A cor diz em que linha se está antes de aparecer qualquer texto.
- Os títulos são horas em letra de lápide romana, a mesma família da inscrição do Arco. O título de abertura aparece gravado no lioz, com a água a cobri-lo.
- Os relâmpagos têm aviso no menu e uma opção para os suavizar.

## Interface sem interface

- **Relógio de pulso:** ao erguer a lanterna, vê-se a hora. É o único contador.
- **Saúde:** respiração, sangue na manga e mão a tremer.
- **Balas:** peso e som do carregador. Premir recarregar com a arma cheia mostra o carregador a Tomás.
- **Máscara:** o vidro embacia, os filtros assobiam. Só existe onde há Tecedores.
- **Orientação:** sinais reais de Lisboa, giz e a corrente da água. O minimapa desaparece.
- **Acessibilidade:** uma opção "Ajudas no ecrã" repõe barras, balas e objetivo. No telemóvel vem ligada.

## Som

- **Tom de Shepard** em cordas graves, a subir sem nunca chegar. O volume segue a altura da água e o alerta da horda.
- **Rangido das estacas** como aviso cinco segundos antes de cada subida brusca.
- **Dois segundos de silêncio** em três momentos: a solda, a rutura das barreiras e a ignição. Mais do que isso gasta o efeito.
- **A chuva** abafa os passos na rua. Debaixo de terra, a proteção acaba.
- Tudo pode ser gerado por código, como o som que o jogo já tem. As vozes de Tomás e Inês ficam em texto até decidires se há gravações.

## Personagens, armas e infetados

- **Tomás** é o sobrevivente que o jogo já tem. Acrescentam-se a luva queimada, a fita na mochila e o relógio.
- **Inês** precisa de modelo próprio: fato de trabalho da proteção civil, maçarico, máscara ao pescoço, cachas claras no coldre.
- **Armas:** machado e M1911-S no Cais, Hunter-06 nos telhados, Bruiser nos cofres, Incinerator no átrio do elevador.
- **Infetados por lugar:** Espreitadores nas ruas, Gritadores no metro, Tecedores nas galerias, Inchado nos cofres. A Quimera passa a ser o Hospedeiro da nave, com um segundo corpo preso aos arcos.

## O final

1. **04:14.** Tomás entra na nave. Inês está viva, junto à válvula. O Hospedeiro acorda.
2. **04:15.** O detonador remoto está partido. Alguém tem de segurar a pressão.
3. **Logo a seguir.** O jogador escolhe com um gesto, sem menu: pousar a mão na válvula ou aceitar a pistola que Inês devolve.
4. **04:15:30, 90 segundos.** Quem sai desce a torre a pé, com a água a subir e a lancha a bater na base.
5. **04:17.** Dois segundos de silêncio e a explosão vista de dentro de água. O relógio parado, cinza à superfície, um tique fora de tempo. Preto.

**Ficar Tomás ou ficar Inês** muda quem se controla na descida e que relógio aparece no fim: o inteiro ou o de vidro partido.

## O que já existe e o que falta

| Peça | Hoje | Trabalho |
| --- | --- | --- |
| Ruas, fachadas, chuva, noite | Pronto | Interiores de loja, barreiras, linha de maré |
| Arco, Cais, Elevador | Versões simples | Modelos de perto, com interior |
| Infetados, armas, Tomás | Refeitos agora | Reskins e a Quimera dos arcos |
| Hospital | Cenário fechado | Dá a base técnica para os interiores |
| Água | Plano fixo | Nível variável, corrente, natação, objetos a boiar |
| Caminhos dos inimigos | Um só piso | Um cenário por lugar, sem pisos sobrepostos |
| Missão | Lista de cinco passos | Capítulos, gravação, cortes, portas com memória |
| Metro, galerias, estacaria, cofres, telhados, Carmo | Não existe | De raiz |
| Inês, relógio, máscara | Não existe | De raiz |

**Decisão técnica principal:** cada lugar é um cenário separado. A história já é feita de cortes, por isso o corte serve de carregamento e nunca é preciso ter a cidade e o metro na memória ao mesmo tempo. A Baixa atual fica como modo livre.

## Fases

| Fase | Entrega | Está pronta quando |
| --- | --- | --- |
| 1. Fatia de prova | Capítulos 1 e 2: Elevador e Cais | Joga-se do arranque ao corte, no computador e no telemóvel, sem ecrã de carregamento |
| 2. Mecanismo | Capítulos, gravação, relógio, água variável, portas com memória | Uma porta trancada por Inês aparece fechada a Tomás depois de recarregar a página |
| 3. À superfície | Capítulos 3, 6 e 7: Arco, interior, telhados | O tiro do telhado resulta sem explicação escrita |
| 4. Debaixo de terra | Capítulos 4, 8, 9 e 10 | Quem testa percebe a viragem no momento da solda, não antes |
| 5. Final | Capítulos 5, 11 e 12, dois finais | O regresso ao elevador bate certo com o capítulo 1 em todos os pormenores |
| 6. Acabamento | Som, acessibilidade, desempenho | Fluido num telemóvel médio e sem erros de continuidade |

## Riscos

- **Desempenho.** Água com reflexos, chuva e horda ao mesmo tempo. Resposta: lugares pequenos e reflexo só onde é a imagem principal. Ainda não medi o jogo num telemóvel real.
- **A viragem adivinha-se.** Resposta: testar a fase 4 com pessoas que não conheçam a história.
- **Medidas em falta.** Não encontrei dimensões da nave do Carmo nem das galerias. Seriam reconstruídas a partir de fotografias, e o Carmo a partir da planta que o jogo tem.
- **O terreno do Carmo.** O jogo põe a base da igreja a 7,5 m, ao nível da Baixa. Tem de subir para cerca de 40 m.
- **Lugares e nomes reais.** Usar o banco inventado e nenhum logótipo verdadeiro.

## Decisões tuas

Sigo as recomendações se não disseres nada.

1. **A lancha vem ter ao elevador** em vez de esperar no Cais. Recomendo: é o que torna os 90 segundos possíveis.
2. **Inês jogável** em três capítulos. Recomendo: sem isso, as portas trancadas não pesam.
3. **Vozes.** Recomendo texto na fase 1 e decidir depois.

## Fontes

- Elevador de Santa Justa: [Carris](https://carris.pt/en/discover/fleet/lift/), [Structurae](https://structurae.net/en/structures/santa-justa-elevator), [UAI](https://www.uai.com.br/curiosidades/2026/12/12/em-lisboa-um-elevador-de-ferro-neogotico-de-1902-tem-45-metros-de-altura-e-liga-a-baixa-ao-largo-do-carmo-santa-justa/)
- Galerias Romanas: [Museu de Lisboa](https://www.museudelisboa.pt/en/sites/roman-galleries), [Visit Lisboa](https://www.visitlisboa.com/pt-pt/locais/galerias-romanas), [24 Notícias](https://24noticias.sapo.pt/vida/artigos/por-que-foram-construidas-era-suposto-ter-agua-como-e-que-as-visitas-esgotam-tao-depressa-fomos-as-galerias-romanas-de-lisboa-procurar-respostas)
- Estação Baixa-Chiado: [Trienal de Lisboa](https://www.trienaldelisboa.com/ohl/en/espaco/estacao-de-metro-baixa-chiado/), [Diário de Notícias](https://www.dn.pt/arquivo/diario-de-noticias/mergulho-no-metro-de-lisboa-aqui-chega-se-a-estar-a-39-metros-de-profundidade-13871180.html)
- Convento do Carmo: [Wikipedia](https://en.wikipedia.org/wiki/Carmo_Convent), [Museu Arqueológico do Carmo](https://museuarqueologicodocarmo.pt/publicacoes/outras_publicacoes/I_congresso_actas/artigos/artigo_127c.pdf)
- Arco e relógio: [Time Out](https://www.timeout.pt/lisboa/pt/noticias/restaurados-ponteiros-do-relogio-do-arco-da-rua-augusta-voltam-a-girar-053125), [Visit Lisboa](https://www.visitlisboa.com/pt-pt/locais/arco-da-rua-augusta)
- Sala dos Cofres: [Observador](https://observador.pt/especiais/contra-obras-prazos-e-polemicas-o-edificio-historico-quer-ser-a-estrela-da-reabertura-do-mude/)
- Estacaria pombalina: [Diário de Notícias](https://www.dn.pt/arquivo/diario-de-noticias/ja-nao-e-preciso-visao-raio-x-para-ver-estacas-da-lisboa-pombalina.html)
