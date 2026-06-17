CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  codigo_interno TEXT DEFAULT '',
  nome TEXT NOT NULL,
  descricao TEXT DEFAULT '',
  marca TEXT DEFAULT '',
  fornecedor TEXT DEFAULT '',
  categoria TEXT DEFAULT '',
  codigo_original TEXT DEFAULT '',
  preco_custo REAL DEFAULT 0,
  preco_venda REAL DEFAULT 0,
  quantidade_minima INTEGER DEFAULT 3,
  localizacao TEXT DEFAULT '',
  status TEXT DEFAULT 'Ativo',
  condicao TEXT DEFAULT 'new',
  ncm TEXT DEFAULT '',
  fotos TEXT DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, sku)
);
CREATE INDEX IF NOT EXISTS idx_products_user ON products(user_id);
CREATE TABLE IF NOT EXISTS inventory (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quantity INTEGER DEFAULT 0,
  min_quantity INTEGER DEFAULT 3,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_inventory_user ON inventory(user_id);
CREATE TABLE IF NOT EXISTS movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT,
  sku TEXT,
  tipo TEXT NOT NULL,
  quantidade INTEGER NOT NULL,
  motivo TEXT DEFAULT '',
  observacao TEXT DEFAULT '',
  usuario TEXT DEFAULT '',
  date TEXT,
  time TEXT,
  date_iso TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_movements_user ON movements(user_id);
CREATE INDEX IF NOT EXISTS idx_movements_product ON movements(product_id);
CREATE TABLE IF NOT EXISTS ads (
  ml_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sku TEXT,
  product_id TEXT,
  store_id TEXT,
  title TEXT,
  price REAL,
  quantity INTEGER,
  status TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ads_user ON ads(user_id);
CREATE INDEX IF NOT EXISTS idx_ads_product ON ads(product_id);
CREATE INDEX IF NOT EXISTS idx_ads_store ON ads(store_id);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT,
  sku TEXT,
  quantity INTEGER,
  total REAL,
  date TEXT,
  date_iso TEXT NOT NULL DEFAULT (datetime('now')),
  ext_order_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_sales_user ON sales(user_id);
CREATE INDEX IF NOT EXISTS idx_sales_order ON sales(user_id, ext_order_id);
CREATE TABLE IF NOT EXISTS settings (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT,
  PRIMARY KEY (user_id, key)
);
CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL DEFAULT (datetime('now')),
  message TEXT
);
CREATE INDEX IF NOT EXISTS idx_logs_user ON logs(user_id);
CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  canal TEXT DEFAULT 'mercado_livre',
  ativo INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stores_user ON stores(user_id);
CREATE TABLE IF NOT EXISTS stock_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  quantity INTEGER DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(product_id, store_id)
);
CREATE INDEX IF NOT EXISTS idx_stock_links_user ON stock_links(user_id);
CREATE INDEX IF NOT EXISTS idx_stock_links_product ON stock_links(product_id);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);
CREATE TABLE IF NOT EXISTS ml_auth (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  access_token TEXT,
  refresh_token TEXT,
  raw_json TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
