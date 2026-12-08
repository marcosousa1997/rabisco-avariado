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
// [texto no cartão, exemplo no campo de escrita]
export const BONUS_CATEGORIES = [
  ['Um tipo de fruta', 'Ex.: manga'],
  ['Um animal da quinta', 'Ex.: porco'],
  ['Um desporto', 'Ex.: ténis'],
  ['Uma profissão', 'Ex.: cabeleireira'],
  ['Algo que há na cozinha', 'Ex.: torradeira'],
  ['Um meio de transporte', 'Ex.: comboio'],
  ['Um animal do mar', 'Ex.: polvo'],
  ['Uma peça de roupa', 'Ex.: casaco'],
  ['Um instrumento musical', 'Ex.: acordeão'],
  ['Um monumento ou local famoso', 'Ex.: Torre de Belém'],
  ['Um objeto que há na casa de banho', 'Ex.: escova de dentes'],
  ['Uma personagem de conto infantil', 'Ex.: Capuchinho Vermelho']
];
