require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ORDERS_DIR = path.join(__dirname, 'orders');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(__dirname));

for (const dir of [ORDERS_DIR, UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 8 * 1024 * 1024 } });

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.post('/create-order', upload.single('receipt'), (req, res) => {
  const { game, package: packageName, playerId, telegram, paymentMethod } = req.body;
  if (!packageName || !playerId) {
    return res.status(400).json({ success: false, message: 'Roblox username and package are required.' });
  }
  const order = {
    id: `EK${Date.now()}`,
    game: game || 'Roblox',
    package: packageName,
    playerId,
    telegram: telegram || null,
    paymentMethod: paymentMethod || null,
    paymentStatus: 'NOT PAID',
    receipt: req.file ? req.file.filename : null,
    createdAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(ORDERS_DIR, `${order.id}.json`), JSON.stringify(order, null, 2));
  return res.json({ success: true, message: 'Order created', order });
});

app.listen(PORT, () => {
  console.log('================================');
  console.log('E-KENZO ROBLOX TOP UP');
  console.log(`Server running on port ${PORT}`);
  console.log('================================');
});
