// Generic, common first names and surnames for generated players.
//
// These are everyday names from many backgrounds, picked to fit a modern pro
// league. They are NOT taken from any list of real players, and no famous
// player's name was hand-picked (CLAUDE.md Hard rule 3). Random first/last
// combinations can still match a real person by chance; that is acceptable
// for names this common. src/sim/names.js re-rolls a short blocklist of
// famous ballplayers' full names.
//
// Order matters for determinism: adding, removing or reordering names
// changes which names a seed produces (but never anyone's ratings, because
// the generator draws names from their own RNG fork).

// prettier-ignore
export const FIRST_NAMES = Object.freeze([
  // English / American
  "James", "John", "Robert", "Michael", "William", "David", "Richard",
  "Joseph", "Thomas", "Charles", "Christopher", "Daniel", "Matthew",
  "Anthony", "Mark", "Donald", "Steven", "Paul", "Andrew", "Joshua",
  "Kenneth", "Kevin", "Brian", "George", "Timothy", "Ronald", "Edward",
  "Jason", "Jeffrey", "Ryan", "Jacob", "Gary", "Nicholas", "Eric",
  "Jonathan", "Stephen", "Larry", "Justin", "Scott", "Brandon", "Benjamin",
  "Samuel", "Gregory", "Alexander", "Frank", "Patrick", "Raymond", "Jack",
  "Dennis", "Jerry", "Tyler", "Aaron", "Adam", "Nathan", "Henry", "Douglas",
  "Zachary", "Peter", "Kyle", "Noah", "Ethan", "Jeremy", "Walter",
  "Christian", "Keith", "Roger", "Terry", "Austin", "Sean", "Gerald", "Carl",
  "Harold", "Dylan", "Arthur", "Lawrence", "Jordan", "Jesse", "Bryan",
  "Billy", "Bruce", "Gabriel", "Joe", "Logan", "Alan", "Albert", "Wayne",
  "Randy", "Vincent", "Mason", "Roy", "Ralph", "Bobby", "Russell", "Bradley",
  "Philip", "Eugene", "Liam", "Lucas", "Owen", "Caleb", "Hunter", "Connor",
  "Wyatt", "Carter", "Landon", "Cole", "Chase", "Blake", "Garrett", "Trevor",
  "Travis", "Derek", "Shane", "Cody", "Dustin", "Corey", "Brett", "Spencer",
  "Colin", "Grant", "Jake", "Luke", "Evan", "Ian", "Max", "Miles", "Tanner",
  "Brody", "Bryce", "Riley", "Jared", "Seth", "Wesley", "Mitchell", "Dalton",
  // African American
  "Marcus", "Darius", "Andre", "Malik", "Jalen", "Terrell", "DeShawn",
  "Jamal", "Tyrone", "Darnell", "Cedric", "Devin", "Isaiah", "Xavier",
  "Quentin", "Marquis", "Lamar", "Dante", "Rashad", "Trey", "Damon",
  "Antoine", "Jerome", "Maurice", "Kendrick", "Desmond", "Elijah", "Jaylen",
  "Tavon", "Demetrius",
  // Spanish / Latin American
  "Jose", "Luis", "Carlos", "Miguel", "Jorge", "Pedro", "Rafael", "Manuel",
  "Ricardo", "Fernando", "Francisco", "Alejandro", "Eduardo", "Javier",
  "Roberto", "Sergio", "Andres", "Diego", "Mario", "Victor", "Oscar",
  "Hector", "Raul", "Ramon", "Julio", "Ruben", "Alberto", "Enrique",
  "Gerardo", "Pablo", "Arturo", "Ernesto", "Felix", "Cesar", "Adrian",
  "Emilio", "Marcos", "Rodrigo", "Santiago", "Mateo", "Alonso", "Ivan",
  "Gustavo", "Wilmer", "Wilson", "Edwin", "Joel", "Nelson", "Darwin",
  "Freddy", "Angel", "Esteban", "Tomas", "Ignacio", "Rolando", "Orlando",
  "Leonel", "Jairo", "Abel", "Domingo", "Ezequiel", "Juan", "Yeison",
  "Ronny", "Anderson", "Junior", "Elian", "Joaquin", "Thiago", "Felipe",
  "Bruno", "Leandro",
  // East and South Asian
  "Hiroshi", "Takumi", "Kenji", "Yuki", "Haruto", "Kaito", "Shota", "Ryota",
  "Kenta", "Sota", "Riku", "Min-jun", "Ji-ho", "Seo-jun", "Hyun-woo",
  "Dong-hyun", "Jae-won", "Wei", "Jun", "Hao", "Kai", "Tao", "Ming", "Minh",
  "Tuan", "Duc", "Arjun", "Rohan", "Vikram", "Ravi",
  // European and other
  "Lars", "Erik", "Anders", "Nils", "Pieter", "Jan", "Sven", "Dmitri",
  "Nikolai", "Pavel", "Stefan", "Marco", "Luca", "Giovanni", "Matteo",
  "Dario", "Paolo", "Declan", "Rory", "Kieran", "Aidan", "Finn", "Callum",
  "Theo", "Rene", "Jean", "Pierre", "Marcel", "Kwame", "Kofi", "Emeka",
  "Tobias", "Jonas", "Elias", "Mikael", "Andrei", "Viktor", "Bastian",
  "Hugo", "Gael",
]);

// prettier-ignore
export const LAST_NAMES = Object.freeze([
  // Common in the United States and Canada
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Miller", "Davis",
  "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
  "Lee", "Thompson", "White", "Harris", "Clark", "Lewis", "Robinson",
  "Walker", "Young", "Allen", "King", "Wright", "Scott", "Hill", "Green",
  "Adams", "Nelson", "Baker", "Hall", "Campbell", "Mitchell", "Carter",
  "Roberts", "Phillips", "Evans", "Turner", "Parker", "Edwards", "Collins",
  "Stewart", "Morris", "Murphy", "Cook", "Rogers", "Morgan", "Cooper",
  "Peterson", "Bailey", "Reed", "Kelly", "Howard", "Cox", "Ward",
  "Richardson", "Watson", "Brooks", "Wood", "James", "Bennett", "Gray",
  "Hughes", "Price", "Sanders", "Myers", "Long", "Ross", "Foster", "Powell",
  "Jenkins", "Perry", "Russell", "Sullivan", "Bell", "Coleman", "Butler",
  "Henderson", "Barnes", "Fisher", "Simmons", "Jordan", "Patterson",
  "Alexander", "Hamilton", "Graham", "Reynolds", "Griffin", "Wallace",
  "West", "Cole", "Hayes", "Bryant", "Gibson", "Ellis", "Stevens", "Murray",
  "Ford", "Marshall", "Owens", "Harrison", "McDonald", "Woods", "Washington",
  "Kennedy", "Wells", "Henry", "Freeman", "Webb", "Tucker", "Burns",
  "Crawford", "Olson", "Simpson", "Porter", "Hunter", "Gordon", "Shaw",
  "Snyder", "Mason", "Dixon", "Hunt", "Hicks", "Holmes", "Palmer", "Wagner",
  "Black", "Robertson", "Boyd", "Rose", "Stone", "Fox", "Warren", "Mills",
  "Meyer", "Rice", "Daniels", "Ferguson", "Nichols", "Stephens", "Weaver",
  "Ryan", "Gardner", "Payne", "Grant", "Dunn", "Spencer", "Hawkins",
  "Arnold", "Pierce", "Hansen", "Peters", "Hart", "Bradley", "Knight",
  "Elliott", "Cunningham", "Duncan", "Armstrong", "Hudson", "Carroll",
  "Lane", "Riley", "Andrews", "Ray", "Berry", "Perkins", "Hoffman",
  "Johnston", "Matthews", "Richards", "Willis", "Carpenter", "Lawrence",
  "Chapman", "Watkins", "Greene", "Wheeler", "Harper", "Burke", "Larson",
  "Morrison", "Franklin", "Carlson", "Carr", "Lawson", "Jacobs", "O'Brien",
  "Lynch", "Bishop", "Montgomery", "Oliver", "Jensen", "Harvey", "Gilbert",
  "Dean", "Sims", "Howell", "Reid", "McCoy", "Burton", "Fuller", "Weber",
  "Welch", "Fields", "Little", "Banks", "Walsh", "Bowman", "Schultz",
  "Fowler", "Brewer", "Holland", "Newman", "Pearson", "Curtis", "Barrett",
  "Keller", "Wade", "Stanley", "Hopkins", "Barnett", "Bates", "Chambers",
  "Caldwell", "Lambert", "Byrd", "Craig", "Lowe", "Frazier", "Powers",
  "Neal", "Leonard", "Sutton", "Fleming", "Rhodes", "Norris", "Jennings",
  "Watts", "Walters", "Moran", "Parks", "Steele", "Vaughn", "Holt",
  // Spanish / Latin American
  "Garcia", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez",
  "Perez", "Sanchez", "Ramirez", "Torres", "Flores", "Rivera", "Gomez",
  "Diaz", "Cruz", "Reyes", "Morales", "Gutierrez", "Ortiz", "Ramos",
  "Chavez", "Mendoza", "Ruiz", "Alvarez", "Castillo", "Jimenez", "Vasquez",
  "Romero", "Moreno", "Herrera", "Medina", "Aguilar", "Castro", "Fernandez",
  "Vargas", "Guzman", "Mendez", "Silva", "Munoz", "Salazar", "Garza", "Soto",
  "Vazquez", "Santos", "Alvarado", "Delgado", "Pena", "Contreras",
  "Sandoval", "Guerrero", "Rios", "Estrada", "Ortega", "Nunez", "Valdez",
  "Maldonado", "Dominguez", "Vega", "Espinoza", "Rojas", "Marquez", "Padilla",
  "Luna", "Mejia", "Acosta", "Cortez", "Navarro", "Figueroa", "Avila",
  "Molina", "Campos", "Miranda", "Ayala", "Carrillo", "Duran", "Leon",
  // East, Southeast and South Asian
  "Nguyen", "Tran", "Pham", "Hoang", "Vu", "Kim", "Park", "Choi", "Kang",
  "Cho", "Yoon", "Jang", "Lim", "Han", "Chen", "Wang", "Li", "Liu", "Zhang",
  "Huang", "Zhao", "Wu", "Zhou", "Wong", "Tanaka", "Sato", "Watanabe", "Ito",
  "Yamamoto", "Nakamura", "Kobayashi", "Kato", "Yoshida", "Patel", "Singh",
  "Sharma", "Kumar", "Gupta",
  // European and other
  "Novak", "Kowalski", "Muller", "Fischer", "Becker", "Romano", "Rossi",
  "Russo", "Ricci", "Bianchi", "Costa", "Ferrari", "Jansen", "Larsen",
  "Nielsen", "Petrov", "Ivanov", "Dubois", "Moreau", "Laurent", "O'Connor",
  "Doyle", "Gallagher", "Quinn", "Brennan", "Okafor", "Mensah", "Cohen",
]);
