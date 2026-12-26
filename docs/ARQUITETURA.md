# Arquitetura

Como se constroem os edifícios, as ruas e os interiores. Tudo é geometria e textura geradas em código; as plantas, alturas e nomes das lojas vêm dos dados abertos em `baixa.json`.

| Parte | Onde | O que faz |
|---|---|---|
| Vãos | `src/baixa/vaos.js` | Janelas, sacadas, portas, montras, gelosias, estores e tábuas em relevo, com o interior visto pelo vidro |
| Fachadas | `src/baixa/facades.js` | Paredes recortadas nos vãos, cantaria, cimalha, beirado, trapeiras, chaminés; ao longe só fica a textura |
| Desgaste | `src/baixa/decay.js` | Escorridos, musgo e reboco caído com o tijolo à vista. A pedra não descasca (`userData.pedra`) |
| Monumentos | `src/baixa/landmarks.js` | Arco da Rua Augusta, D. José I, Rossio |
| Chão | `src/baixa/environment.js`, `src/story/city.ts` | Calçada, asfalto, poças, lancil, cercadura de basalto, sarjetas, pilaretes |
| Telhados | `src/story/places/telha.ts`, `telhados.ts` | Telha a telha onde se anda, empenas partidas, vigas à vista |
| Interiores | `src/story/places/*.ts` | Casa pombalina, estacaria, galerias, cofres, metro, Carmo |

## Regras

- Nada assenta no ar: hera nasce de um caule encostado à parede, cabos saem de uma caixa, letreiros ficam abaixo das mísulas.
- Cada prédio varia em cércea, sacadas, gelosias, tábuas e trapeiras, mas sempre a partir do seu número, para ficar igual em todas as visitas.
- As luzes verdadeiras são poucas; o resto do lume é uma poça de luz pintada no chão.

## O que é inventado

O interior dos prédios, os cofres, as galerias transitáveis e o bairro à volta dos telhados. A proporção dos vãos segue o tipo pombalino, não o levantamento de cada fachada.
