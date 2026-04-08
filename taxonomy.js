/* ============================================================
   CebraspePremium — Taxonomia (Matéria → Assunto)
   Classifica cada questão do banco em um "assunto" (subtema)
   por meio de heurísticas de palavras-chave aplicadas ao
   enunciado. Roda uma vez no load e injeta `q.assunto` em
   cada item de window.QUESTOES — sem alterar o arquivo fonte.
   ============================================================ */
(function(){
  'use strict';

  // Regras: { subject: [ { assunto, kw:[regex] } ... ] }
  // A primeira regra que casar vence; se nenhuma casar → "Geral".
  const RULES = {
    'Língua Portuguesa':[
      { assunto:'Sintaxe',                kw:[/vírgula|sintátic|oraç|sujeito|predicado|adjunto|complemento|regência|concordância/i] },
      { assunto:'Morfologia',             kw:[/morfo|substantiv|adjetiv|advérbio|verbo|particípio|composição|justaposição|aglutinação|sufix|prefix|formação da palavra/i] },
      { assunto:'Semântica',              kw:[/sentido|sinôn|equival|significad|conota|denota|figura de linguagem|metáfora|metonímia/i] },
      { assunto:'Literatura',             kw:[/literatura|romantism|modernism|barroco|arcadism|realismo|parnasian|naturalism|machado|drummond|alvares|períod literári/i] },
      { assunto:'Interpretação de texto', kw:[/.*/] }
    ],
    'Língua Inglesa':[
      { assunto:'Vocabulário',            kw:[/replace|synonym|word|meaning|substitut/i] },
      { assunto:'Pronomes e referência',  kw:[/pronoun|refer|"it"|"this"|"that"/i] },
      { assunto:'Interpretação de texto', kw:[/.*/] }
    ],
    'Língua Espanhola':[
      { assunto:'Vocabulário',            kw:[/sinón|palabra|significad|sustituir/i] },
      { assunto:'Gramática',              kw:[/verbo|tiempo|conjugación|pronombre/i] },
      { assunto:'Interpretação de texto', kw:[/.*/] }
    ],
    'Matemática':[
      { assunto:'Estatística e Probabilidade', kw:[/probabilidad|média|mediana|moda|desvio|variân|estatístic|amostr|frequên/i] },
      { assunto:'Geometria',              kw:[/triângulo|quadrado|retângulo|círculo|área|perímetro|volume|ângulo|cilindro|esfera|geom/i] },
      { assunto:'Funções',                kw:[/função|f\(x\)|gráfico|domínio|imagem|logaritm|exponencial/i] },
      { assunto:'Álgebra',                kw:[/equaç|polinômi|matriz|determinante|sistema|inequaç|raiz/i] },
      { assunto:'Aritmética',             kw:[/.*/] }
    ],
    'Química':[
      { assunto:'Química Orgânica',       kw:[/orgânic|hidrocarbon|álcool|éster|alcano|alceno|isomer|cadeia carbon/i] },
      { assunto:'Físico-Química',         kw:[/termoquím|cinétic|equilíbrio|entalpia|entropia|eletroquím|ph |solução|concentr/i] },
      { assunto:'Química Geral',          kw:[/.*/] }
    ],
    'Física':[
      { assunto:'Mecânica',               kw:[/força|velocidade|acelera|cinemát|dinâmic|movimento|atrito|massa|gravidade|hidráulic|pressão/i] },
      { assunto:'Termodinâmica',          kw:[/temperatur|calor|térmic|gás|dilataç|entropia/i] },
      { assunto:'Eletromagnetismo',       kw:[/elétric|eletromagn|corrente|tensão|resistência|circuito|capacit|magnétic|campo/i] },
      { assunto:'Óptica e Ondas',         kw:[/luz|óptic|onda|frequência|reflex|refraç|lente|espelho/i] },
      { assunto:'Geral',                  kw:[/.*/] }
    ],
    'Biologia':[
      { assunto:'Genética',               kw:[/gen|dna|rna|cromossom|herança|alelo|mendel/i] },
      { assunto:'Ecologia',               kw:[/ecossistema|biom|cadeia alimentar|sustentabil|ambiente|biodivers/i] },
      { assunto:'Citologia',              kw:[/célul|membrana|organela|mitose|meiose|núcleo|citoplasma/i] },
      { assunto:'Fisiologia',             kw:[/sistema (digest|respirat|nervos|circulat|imune)|hormôn|órgão/i] },
      { assunto:'Evolução',               kw:[/evoluç|seleção natural|darwin|espécie|adaptação/i] },
      { assunto:'Botânica e Zoologia',    kw:[/planta|vegetal|animal|reino|fungo|bactéri/i] },
      { assunto:'Geral',                  kw:[/.*/] }
    ],
    'História':[
      { assunto:'Idade Antiga',           kw:[/grécia|roma|antiguidade|egito|mesopot/i] },
      { assunto:'Idade Média',            kw:[/feudal|medieval|idade média|cruzad|igreja católica/i] },
      { assunto:'Idade Moderna',          kw:[/absolutism|reforma|renascimento|colonização|mercantilism|iluminism|revolução francesa|independência/i] },
      { assunto:'História do Brasil',     kw:[/brasil|brasileir|getúlio|vargas|república|império|imperador|regência|escrav|abolição|inconfid/i] },
      { assunto:'Idade Contemporânea',    kw:[/guerra mundial|guerra fria|nazis|fascis|revolução industrial|comunism|capitalism/i] },
      { assunto:'Geral',                  kw:[/.*/] }
    ],
    'Geografia':[
      { assunto:'Geografia Física',       kw:[/relevo|clima|hidrograf|vegetação|solo|biom|geomorfo/i] },
      { assunto:'Geografia Humana',       kw:[/população|urban|migração|demografi|cidade|rural/i] },
      { assunto:'Geopolítica',            kw:[/geopolític|globaliz|bloco econômic|onu|otan|guerra/i] },
      { assunto:'Geografia do Brasil',    kw:[/brasil|região (norte|nordeste|sul|sudeste|centro)/i] },
      { assunto:'Geral',                  kw:[/.*/] }
    ],
    'Filosofia':[ { assunto:'Geral', kw:[/.*/] } ],
    'Sociologia':[
      { assunto:'Mobilidade e estratificação', kw:[/mobilidade|estratif|classe social/i] },
      { assunto:'Cultura e sociedade',         kw:[/cultura|identidade|grupo/i] },
      { assunto:'Geral',                       kw:[/.*/] }
    ],
    'Artes':[ { assunto:'Geral', kw:[/.*/] } ],
    'Educação Física':[ { assunto:'Geral', kw:[/.*/] } ]
  };

  function classify(q){
    const rules = RULES[q.subject] || [{ assunto:'Geral', kw:[/.*/] }];
    const text = (q.enunciado||'') + ' ' + q.alternativas.map(a=>a.texto).join(' ');
    for(const r of rules){
      for(const re of r.kw){ if(re.test(text)) return r.assunto; }
    }
    return 'Geral';
  }

  function annotate(){
    const QS = window.QUESTOES || [];
    QS.forEach(q => { if(!q.assunto) q.assunto = classify(q); });
    return QS;
  }

  // Auto-run o mais cedo possível (antes do script.js renderizar)
  annotate();

  // Helpers públicos
  window.Taxonomy = {
    annotate,
    // Map<subject, Map<assunto, items[]>>
    groupBySubjectAssunto(){
      const QS = window.QUESTOES || [];
      const out = new Map();
      QS.forEach(q => {
        if(!out.has(q.subject)) out.set(q.subject, new Map());
        const sub = out.get(q.subject);
        if(!sub.has(q.assunto)) sub.set(q.assunto, []);
        sub.get(q.assunto).push(q);
      });
      return out;
    },
    // Map<assunto, items[]> apenas
    groupByAssunto(){
      const QS = window.QUESTOES || [];
      const out = new Map();
      QS.forEach(q => {
        if(!out.has(q.assunto)) out.set(q.assunto, []);
        out.get(q.assunto).push(q);
      });
      return out;
    }
  };
})();
