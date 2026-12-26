# Arquitetura

Como se constroem os edifícios, as ruas e os interiores. Tudo é geometria e textura geradas em código; as plantas, alturas e nomes das lojas vêm dos dados abertos em `baixa.json`.

| Parte | Onde | O que faz |
|---|---|---|
| Vãos | `src/baixa/vaos.js` | Janelas, sacadas, portas, montras, gelosias, estores e tábuas em relevo, com o interior visto pelo vidro |
| Fachadas | `src/baixa/facades.js` | Paredes recortadas nos vãos, cantaria, cimalha, beirado, trapeiras, chaminés; ao longe só fica a textura |
| Desgaste | `src/baixa/decay.js` | Escorridos, musgo e reboco caído com o tijolo à vista. A pedra não descasca (`userData.pedra`) |
| Monumentos | `src/baixa/landmarks.js`, `arco.js`, `monumentos.js`, `cantaria.js` | Arco da Rua Augusta, D. José I, Cais das Colunas, Rossio, Teatro D. Maria II, Estação do Rossio, Santa Justa, a frente da Sé e o exterior do Carmo. Cada praça só se desenha de onde se pode ver |
| Sujidade da pedra | `encardir` em `src/baixa/vaos.js` | Mede quanto cada ponto está metido em reentrâncias e escurece-o |
| Estatuária | `src/baixa/sculptures.js`, `tools/models/arco.py`, `estatua.py` | Figuras do Arco, do pedestal e do rei a cavalo |
| Gente | `src/baixa/people.js`, `tools/models/gente.py` | Doze corpos com ciclo de passo e duas poses paradas; a cor da roupa varia de pessoa para pessoa |
| Trânsito e pombos | `src/baixa/transito.js` | Circuitos fechados pela rede de ruas; os carros param para peões, elétricos e outros carros |
| Mobiliário | `src/baixa/mobiliario.js` | Bancos, papeleiras, frades, passadeiras, sinais e tampas, num raio de 90 m |
| Noite | `src/baixa/noite.js` | Todas as lanternas e projetores somados num mapa visto de cima, que cada material lê |
| Chão | `src/baixa/environment.js`, `src/story/city.ts` | Calçada, asfalto, poças, lancil, cercadura de basalto, sarjetas, pilaretes |
| Telhados | `src/story/places/telha.ts`, `telhados.ts` | Telha a telha onde se anda, empenas partidas, vigas à vista |
| Interiores | `src/story/places/*.ts` | Casa pombalina, estacaria, galerias, cofres, metro, Carmo |

## Regras

- Paredes que dão para pátios fechados têm janelas pintadas; as que se veem da rua têm janelas verdadeiras. `node tools/traseiras.cjs` marca-as em `baixa.json`, depois de `tools/build_data.py`.
- Nada assenta no ar: hera nasce de um caule encostado à parede, cabos saem de uma caixa, letreiros ficam abaixo das mísulas.
- Cada prédio varia em cércea, sacadas, gelosias, tábuas e trapeiras, mas sempre a partir do seu número, para ficar igual em todas as visitas.
- As luzes verdadeiras são poucas; o resto do lume é uma poça de luz pintada no chão.

## O que é inventado

As árvores e a esplanada da Praça da Figueira, e as faces laterais e de trás do Teatro D. Maria II. A frente da Sé foi feita de memória da sua composição (duas torres com ameias, portal românico, rosácea), sem fotografia nem medidas.

No passeio, a posição de bancos, papeleiras, bocas de incêndio, sinais e de parte dos candeeiros do Rossio e da Figueira. O muro que sustenta o Carmo substitui a encosta e as casas que lá estão, porque o relevo de que dispomos é demasiado suave nesse ponto. As figuras do Arco são aproximações às estátuas, não retratos.

O interior dos prédios, os cofres, as galerias transitáveis e o bairro à volta dos telhados. A proporção dos vãos segue o tipo pombalino, não o levantamento de cada fachada.
