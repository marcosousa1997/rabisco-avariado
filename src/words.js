// Lista de palavras original, em português de Portugal.
// Regras: coisas que se conseguem desenhar em 60 s; sem marcas registadas; sem palavras ofensivas.
// (Dificuldade em 3 níveis e mais palavras ficam para uma próxima revisão.)

export const WORDS = [
  { id: 'animais', nome: 'Animais', palavras: [
    'Polvo', 'Galo', 'Girafa', 'Tartaruga', 'Caracol', 'Pinguim', 'Elefante', 'Borboleta', 'Cavalo-marinho', 'Coruja',
    'Camelo', 'Aranha', 'Ouriço', 'Golfinho', 'Cegonha', 'Raposa', 'Lagosta', 'Morcego', 'Papagaio', 'Esquilo',
    'Gaivota', 'Crocodilo', 'Minhoca', 'Joaninha', 'Tubarão', 'Pato', 'Burro', 'Foca', 'Tigre', 'Coelho',
    'Baleia', 'Cobra', 'Sapo', 'Abelha', 'Leão'
  ] },
  { id: 'comida', nome: 'Comida', palavras: [
    'Pastel de nata', 'Francesinha', 'Sardinha', 'Pão com chouriço', 'Ovo estrelado', 'Gelado', 'Melancia', 'Cenoura', 'Pizza', 'Sopa',
    'Bacalhau', 'Castanhas', 'Arroz doce', 'Hambúrguer', 'Cachorro', 'Pipocas', 'Bolo de aniversário', 'Queijo', 'Espetada', 'Ananás',
    'Cebola', 'Cereja', 'Tosta mista', 'Sandes de leitão', 'Bolacha', 'Morango', 'Banana', 'Tomate', 'Batatas fritas', 'Sushi',
    'Ginja', 'Broa', 'Salada', 'Chocolate', 'Panqueca'
  ] },
  { id: 'coisas', nome: 'Coisas', palavras: [
    'Bicicleta', 'Guarda-chuva', 'Telemóvel', 'Óculos de sol', 'Chave', 'Relógio', 'Vela', 'Tesoura', 'Escova de dentes', 'Mala de viagem',
    'Candeeiro', 'Martelo', 'Balão', 'Cadeado', 'Espelho', 'Lanterna', 'Despertador', 'Frigorífico', 'Bússola', 'Chapéu de palha',
    'Aspirador', 'Mochila', 'Colher de pau', 'Ferro de engomar', 'Serrote', 'Ventoinha', 'Tomada', 'Carrinho de compras', 'Almofada', 'Cobertor',
    'Auscultadores', 'Máquina fotográfica', 'Telecomando', 'Cabide', 'Vassoura'
  ] },
  { id: 'lugares', nome: 'Lugares', palavras: [
    'Farol', 'Castelo', 'Praia', 'Ponte', 'Moinho', 'Biblioteca', 'Aeroporto', 'Padaria', 'Quinta', 'Estádio',
    'Igreja', 'Mercado', 'Cinema', 'Escola', 'Hospital', 'Jardim', 'Torre', 'Gruta', 'Ilha', 'Mosteiro',
    'Campo de futebol', 'Parque de campismo', 'Piscina', 'Oficina', 'Estação de comboio', 'Sucata', 'Vinha', 'Barragem', 'Pelourinho', 'Palheiro',
    'Casa de banho', 'Sótão', 'Elevador', 'Rotunda', 'Esplanada'
  ] },
  { id: 'profissoes', nome: 'Profissões', palavras: [
    'Bombeiro', 'Pescador', 'Cabeleireiro', 'Pedreiro', 'Padeiro', 'Astronauta', 'Médica', 'Carteiro', 'Pintor', 'Cozinheira',
    'Mágico', 'Polícia', 'Professor', 'Agricultor', 'Jardineiro', 'Mecânico', 'Fotógrafa', 'Dentista', 'Eletricista', 'Palhaço',
    'Cantor', 'Veterinária', 'Pirata', 'Motorista', 'Cavaleiro', 'Arquiteta', 'Ceramista', 'Gelateiro', 'Músico de rua', 'Juiz de futebol'
  ] },
  { id: 'acoes', nome: 'Ações', palavras: [
    'Fazer surf', 'Andar de autocarro', 'Lavar os dentes', 'Dormir a sesta', 'Tirar uma selfie', 'Plantar uma árvore', 'Regar as plantas', 'Jogar às cartas', 'Pescar', 'Andar de baloiço',
    'Cozinhar', 'Pintar a casa', 'Tocar guitarra', 'Cortar o cabelo', 'Fazer ginástica', 'Apanhar uma boleia', 'Fugir de uma abelha', 'Dançar o vira', 'Ler um livro', 'Assar castanhas',
    'Atravessar a rua', 'Ver televisão', 'Fazer uma festa', 'Subir uma montanha', 'Mergulhar', 'Passear o cão', 'Varrer o chão', 'Fazer bolos', 'Escrever uma carta', 'Pedir boleia'
  ] },
  { id: 'natureza', nome: 'Natureza', palavras: [
    'Arco-íris', 'Vulcão', 'Cascata', 'Cacto', 'Girassol', 'Tempestade', 'Lua cheia', 'Floresta', 'Cogumelo', 'Duna',
    'Trovoada', 'Estrela cadente', 'Nevoeiro', 'Ondas', 'Eucalipto', 'Pinhal', 'Sobreiro', 'Rio', 'Montanha', 'Nuvem',
    'Tornado', 'Gelo', 'Pôr do sol', 'Relâmpago', 'Neve', 'Flor', 'Folha seca', 'Pedra', 'Lago', 'Oliveira'
  ] },
  { id: 'transportes', nome: 'Transportes', palavras: [
    'Comboio', 'Elétrico', 'Autocarro', 'Barco à vela', 'Helicóptero', 'Trotinete', 'Metro', 'Camião do lixo', 'Teleférico', 'Balão de ar quente',
    'Ambulância', 'Moto', 'Tuk-tuk', 'Submarino', 'Foguetão', 'Carroça', 'Ferry', 'Táxi', 'Mota de água', 'Carro de bombeiros',
    'Skate', 'Triciclo', 'Paraquedas', 'Cruzeiro', 'Trator', 'Bicicleta elétrica', 'Avião', 'Gôndola', 'Carrinha', 'Patins'
  ] },
  { id: 'desporto', nome: 'Desporto e lazer', palavras: [
    'Futebol', 'Ténis', 'Natação', 'Basquetebol', 'Xadrez', 'Ioga', 'Karaté', 'Ciclismo', 'Golfe', 'Ginástica',
    'Surf', 'Esqui', 'Boxe', 'Patinagem', 'Râguebi', 'Pesca desportiva', 'Escalada', 'Dominó', 'Bowling', 'Karaoke',
    'Pingue-pongue', 'Badminton', 'Corrida', 'Salto à vara', 'Voleibol', 'Dardos', 'Puzzle', 'Papagaio de papel', 'Jogo da malha', 'Hóquei em patins'
  ] },
  { id: 'casa', nome: 'Em casa', palavras: [
    'Sofá', 'Rádio', 'Máquina de lavar', 'Chaminé', 'Cama de beliche', 'Janela', 'Fogão', 'Varanda', 'Estendal', 'Banheira',
    'Mesa de jantar', 'Candeeiro de teto', 'Tapete', 'Cortina', 'Garagem', 'Escadas rolantes', 'Despensa', 'Microondas', 'Torneira', 'Campainha',
    'Porta', 'Telhado', 'Lareira', 'Estante', 'Quadro', 'Gaveta', 'Roupeiro', 'Lava-loiça', 'Tábua de engomar', 'Caixa do correio'
  ] },
  { id: 'roupa', nome: 'Roupa e acessórios', palavras: [
    'Chapéu', 'Cachecol', 'Botas de borracha', 'Gravata', 'Chinelos', 'Mala de mão', 'Pijama', 'Luvas', 'Boné', 'Meias',
    'Casaco de pele', 'Fato de banho', 'Vestido de noiva', 'Sapatos de salto', 'Cinto', 'Anel', 'Brincos', 'Camisola de lã', 'Avental', 'Capa de chuva',
    'Laço', 'Colete refletor', 'Máscara de carnaval', 'Toalha', 'Fralda', 'Mantilha', 'Tiara', 'Bata', 'Meia-calça', 'Gorro'
  ] },
  { id: 'cultura', nome: 'Cultura e festas', palavras: [
    'Galo de Barcelos', 'Fado', 'Guitarra portuguesa', 'Carnaval', 'Árvore de Natal', 'Presépio', 'Fogo de artifício', 'Procissão', 'Marchas populares', 'Santos populares',
    'Manjerico', 'Azulejos', 'Bacalhau com natas', 'Feira de gado', 'Banda filarmónica', 'Cantar os Reis', 'Bolo-rei', 'Rancho folclórico', 'Casamento', 'Batizado',
    'Comunhão', 'Bolo de noiva', 'Convite de casamento', 'Cortejo', 'Sardinhada', 'Magusto', 'Romaria', 'Festa da aldeia', 'Pai Natal', 'Ovos da Páscoa'
  ] }
];

// Categorias mais gerais (bónus): o jogador escolhe uma palavra dentro da categoria.
// [texto no cartão, exemplo no campo de escrita, palavras que o verificador reconhece (separadas por |)]
export const BONUS_CATEGORIES = [
  ['Um tipo de fruta', 'Ex.: manga', 'maçã|pera|banana|laranja|tangerina|limão|uva|morango|cereja|melancia|melão|ananás|manga|kiwi|pêssego|ameixa|figo|romã|papaia|maracujá|framboesa|mirtilo|dióspiro|nêspera|abacate|coco|lima|pomelo|goiaba|alperce|amora|tâmara|pitaia|lichia|clementina'],
  ['Um animal da quinta', 'Ex.: porco', 'porco|vaca|galinha|galo|cavalo|burro|ovelha|cabra|pato|ganso|peru|coelho|boi|touro|vitela|porca|cordeiro|pónei|égua|cão|gato|pinto|borrego|leitão|mula|cabrito'],
  ['Um desporto', 'Ex.: ténis', 'futebol|ténis|basquetebol|andebol|voleibol|natação|ciclismo|atletismo|ginástica|judo|karaté|râguebi|golfe|surf|esgrima|boxe|ténis de mesa|padel|hóquei|patinagem|equitação|remo|vela|triatlo|maratona|esqui|snowboard|badminton|basebol|críquete|escalada|halterofilia|xadrez|skate|lutas|fórmula 1|ciclismo|corrida|hipismo|canoagem|mergulho|bowling'],
  ['Uma profissão', 'Ex.: cabeleireira', 'médico|enfermeiro|professor|polícia|bombeiro|padeiro|cabeleireiro|cozinheiro|advogado|engenheiro|arquiteto|pintor|carpinteiro|eletricista|canalizador|mecânico|motorista|piloto|agricultor|pescador|jardineiro|dentista|veterinário|músico|cantor|ator|escritor|jornalista|fotógrafo|costureiro|alfaiate|açougueiro|talhante|pedreiro|cientista|astronauta|taxista|barbeiro|carteiro|secretário|contabilista|juiz|farmacêutico|empregado de mesa|cozinheira|enfermeira|professora|médica|costureira|florista|padeira'],
  ['Algo que há na cozinha', 'Ex.: torradeira', 'fogão|frigorífico|forno|micro-ondas|torradeira|batedeira|liquidificadora|panela|frigideira|tacho|colher|garfo|faca|prato|copo|chávena|tigela|tábua de corte|ralador|escorredor|chaleira|cafeteira|máquina de lavar loiça|lava-loiça|torneira|avental|luvas de cozinha|espátula|concha|rolo da massa|abre-latas|saca-rolhas|tampa|balança|jarro|bule|cesto do pão|tabuleiro|microondas|exaustor|congelador|varinha mágica|panela de pressão|moinho|travessa'],
  ['Um meio de transporte', 'Ex.: comboio', 'carro|autocarro|comboio|avião|barco|navio|bicicleta|mota|motociclo|camião|táxi|metro|elétrico|helicóptero|trotinete|skate|teleférico|ferry|submarino|tractor|trator|balão de ar quente|carroça|cavalo|foguetão|jipe|ambulância|lancha|veleiro|canoa|patins|carrinha|tuk-tuk|segway|funicular|barco a vela'],
  ['Um animal do mar', 'Ex.: polvo', 'polvo|lula|peixe|tubarão|baleia|golfinho|tartaruga|caranguejo|lagosta|camarão|estrela-do-mar|medusa|cavalo-marinho|foca|leão-marinho|pinguim|raia|enguia|ouriço-do-mar|craca|sardinha|atum|bacalhau|polvo|orca|moreia|lavagante|mexilhão|ameijoa|amêijoa|berbigão|concha|cachalote|peixe-espada|robalo|dourada|solha|linguado|garoupa|lampreia|búzio|anémona|coral|lapa|percebe|manta|baiacu|peixe-palhaço|narval|morsa|cavala|cherne'],
  ['Uma peça de roupa', 'Ex.: casaco', 'casaco|camisola|camisa|t-shirt|calças|calções|saia|vestido|fato|gravata|meias|sapatos|botas|chinelos|sandálias|chapéu|boné|gorro|cachecol|luvas|cinto|pijama|roupão|fato de banho|biquíni|colete|blusa|coletes|impermeável|capa de chuva|blazer|jeans|ténis|sweatshirt|polar|camisola de lã|collants|meia-calça|fato de treino|avental|bata|boxers|cuecas|soutien|sutiã|shorts|polo|casaco de pele|kispo|gabardine|sobretudo|samarra|xaile|lenço'],
  ['Um instrumento musical', 'Ex.: acordeão', 'guitarra|piano|violino|violoncelo|flauta|trompete|saxofone|bateria|tambor|acordeão|harpa|clarinete|trombone|tuba|viola|contrabaixo|ukulele|cavaquinho|gaita de foles|gaita|harmónica|órgão|xilofone|pandeireta|maracas|bongo|oboé|fagote|banjo|bandolim|guitarra portuguesa|viola da terra|concertina|cornamusa|castanholas|triângulo|pandeiro|teclado|sintetizador|baixo|apito|berimbau|sanfona|realejo|bombo|ferrinhos|adufe|flauta de pã|didgeridoo'],
  ['Um monumento ou local famoso', 'Ex.: Torre de Belém', 'torre de belém|mosteiro dos jerónimos|torre eiffel|coliseu|estátua da liberdade|big ben|muralha da china|pirâmides|taj mahal|cristo redentor|sagrada família|machu picchu|acrópole|partenon|arco do triunfo|louvre|torre de pisa|tower bridge|empire state|palácio da pena|castelo de são jorge|ponte 25 de abril|ponte luís i|torre dos clérigos|santuário de fátima|sé de braga|bom jesus|convento de cristo|palácio de queluz|castelo de guimarães|mosteiro da batalha|mosteiro de alcobaça|casa da música|oceanário|padrão dos descobrimentos|elevador de santa justa|cabo da roca|praça do comércio|ponte vasco da gama|livraria lello|palácio da bolsa|torre de londres|buckingham|kremlin|alhambra|stonehenge|opera de sydney|ópera de sydney|monte rushmore|chichen itza|petra|angkor wat|pontão|ribeira|aqueduto das águas livres|jerónimos|belém|sagres|farol|castelo|sé|palácio|arco da rua augusta|torre de belem'],
  ['Um objeto que há na casa de banho', 'Ex.: escova de dentes', 'escova de dentes|pasta de dentes|sabonete|champô|shampoo|toalha|espelho|chuveiro|banheira|sanita|bidé|lavatório|torneira|papel higiénico|secador|escova do cabelo|pente|fio dental|gel de banho|esponja|tapete|cortina|balança|desodorizante|máquina de barbear|lâmina|tesoura|gel|cotonetes|lixo|escovilhão|cesto da roupa|toalheiro|dispensador|copo|saboneteira|sais de banho|creme|perfume|lenços|rolo de papel|cabide|chinelos|touca|banco|armário|prateleira|ducha|rodapé|autoclismo|escova da sanita|escova de unhas|pedra-pomes|cortador de unhas|pinça|limas|toalhete'],
  ['Uma personagem de conto infantil', 'Ex.: Capuchinho Vermelho', 'capuchinho vermelho|lobo mau|cinderela|gata borralheira|branca de neve|bela adormecida|rapunzel|pinóquio|hansel|gretel|patinho feio|pequena sereia|polegarzinha|gato das botas|os três porquinhos|rei leão|aladino|peter pan|alice|bela|fera|mogli|ali babá|pedro e o lobo|soldadinho de chumbo|rainha má|bruxa|madrasta|príncipe|princesa|dragão|fada|fada madrinha|sete anões|três ursos|ricitos de ouro|sapo|pulgarcito|joão e o pé de feijão|gigante|mágico de oz|dorothy|peter|wendy|capitão gancho|soldadinho|flautista de hamelin|a pequena vendedora de fósforos|a menina dos fósforos|barba azul|patinho|gato|lobo|porquinho|porquinho prático|porquinho heitor|porquinho cícero|tom polegar|branca|cinderela|rapunzel']
];

export function bonusList(cat) {
  const e = BONUS_CATEGORIES.find((c) => c[0] === cat);
  return e ? e[2].split('|') : [];
}
