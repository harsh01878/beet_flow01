require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization','x-admin-key'] }));
app.use(express.json());

// ── MONGOOSE MODELS ──
const songSchema = new mongoose.Schema({
  title: String, artist: String, genre: { type: String, default: 'Unknown' },
  file: String, cover: { type: String, default: '' },
  rank: { type: Number, default: 0 }, duration: { type: Number, default: 0 },
  trending: { type: Boolean, default: false }, plays: { type: Number, default: 0 },
  likes: { type: Number, default: 0 }, source: { type: String, default: 'local' },
  youtubeId: { type: String, default: '' }
}, { timestamps: true });
const Song = mongoose.model('Song', songSchema);

const userSchema = new mongoose.Schema({
  name: String, email: { type: String, unique: true }, password: String,
  role: { type: String, default: 'user' }
}, { timestamps: true });
const User = mongoose.model('User', userSchema);

// ── SEED DATA ──
const SEED_SONGS = [
  { rank:1,  title:'Tu Banja Gali Benaras Ki', artist:'Asees Kaur',        genre:'Devotional', file:'409081-asees-kaur---tu-banja-gali-benaras-ki-feat.-asees-kaur.mp3', trending:true  },
  { rank:2,  title:'Baithe Baithe',             artist:'Aishwarya Pandit',  genre:'Romantic',   file:'524094-aishwarya-pandit---baithe-baithe.mp3',                        trending:false },
  { rank:3,  title:'Tujh Mein Rab Dikhta Hai',  artist:'Roop Kumar Rathod', genre:'Bollywood',  file:'540056-tujh-mein-rab-dikhta-hai.mp3',                                trending:true  },
  { rank:4,  title:'Tere Sang Yaara Remix',      artist:'Atif Aslam',        genre:'Romantic',   file:'666910-atif-aslam---tere-sang-yaara---remix.mp3',                    trending:true  },
  { rank:5,  title:'Marziyan',                   artist:'Arijit Singh',      genre:'Romantic',   file:'Arijit_Singh_Marziyan(256k).mp3',                                    trending:true  },
  { rank:6,  title:'Ishq Hai Tamil Kadhale',     artist:'Armaan Malik',      genre:'Fusion',     file:'Hindi_Ishq_hai_Tamil_Kadhale(256k).mp3',                             trending:false },
  { rank:7,  title:'Hoshwalon Ko Khabar Kya',    artist:'Jagjit Singh',      genre:'Ghazal',     file:'Hoshwalon_Ko_Khabar_Kya(128k).mp3',                                  trending:false },
  { rank:8,  title:'Kahani Meri',                artist:'Kaifi Khalil',      genre:'Indie',      file:'Kahani_Meri(128k).mp3',                                              trending:true  },
  { rank:9,  title:'Barbaad — Saiyaara',         artist:'Jubin Nautiyal',    genre:'Romantic',   file:'Barbaad_Saiyaara(256k).mp3',                                         trending:true  },
  { rank:10, title:'Aaoge Jab Tum',              artist:'Ustad Rashid Khan', genre:'Ghazal',     file:'Aaoge_Jab_Tum(128k).mp3',                                            trending:false },
  { rank:11, title:'Main Pal Do Pal Ka Shayar',  artist:'Mukesh, Amitabh',  genre:'Classic',    file:'Main_Pal_Do_Pal_Ka_Shayar(256k).mp3',                                trending:false },
  { rank:12, title:'Bollywood Mix',              artist:'Various Artists',   genre:'Bollywood',  file:'mondamusic-bollywood-499178.mp3',                                     trending:false },
  { rank:13, title:'Rubaru',                     artist:'Vishal Mishra',     genre:'Romantic',   file:'Rubaru_Khuda_Haafiz_2(256k).mp3',                                    trending:true  },
  { rank:14, title:'The Mountain',               artist:'Instrumental',      genre:'Ambient',    file:'the_mountain-496551.mp3',                                            trending:false },
];

// ── HELPERS ──
const signToken = id => jwt.sign({ id }, process.env.JWT_SECRET || 'secret', { expiresIn: '30d' });
const adminCheck = (req, res, next) => {
  if (req.headers['x-admin-key'] !== process.env.ADMIN_KEY) return res.status(403).json({ success: false, message: 'Invalid admin key' });
  next();
};
const authCheck = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return next();
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    req.user = await User.findById(decoded.id);
    next();
  } catch { next(); }
};

// ── ROUTES ──
app.get('/', (req, res) => res.json({ success: true, message: 'BEATVAULT API live 🎵' }));

// Songs
app.get('/api/songs', async (req, res) => {
  try { const songs = await Song.find().sort({ rank: 1 }); res.json({ success: true, count: songs.length, data: songs }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.post('/api/songs/:id/play', async (req, res) => {
  try { const s = await Song.findByIdAndUpdate(req.params.id, { $inc: { plays: 1 } }, { new: true }); res.json({ success: true, plays: s?.plays }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.post('/api/songs/:id/like', authCheck, async (req, res) => {
  try { const s = await Song.findByIdAndUpdate(req.params.id, { $inc: { likes: 1 } }, { new: true }); res.json({ success: true, likes: s?.likes }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ success: false, message: 'All fields required' });
    if (await User.findOne({ email })) return res.status(400).json({ success: false, message: 'Email already exists' });
    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed });
    res.status(201).json({ success: true, token: signToken(user._id), user: { id: user._id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    res.json({ success: true, token: signToken(user._id), user: { id: user._id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.get('/api/auth/me', authCheck, (req, res) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authenticated' });
  res.json({ success: true, user: { id: req.user._id, name: req.user.name, email: req.user.email } });
});

// Admin
app.post('/api/admin/seed', adminCheck, async (req, res) => {
  try {
    const count = await Song.countDocuments();
    if (count > 0) return res.json({ success: true, message: `Already seeded. ${count} songs exist.` });
    await Song.insertMany(SEED_SONGS);
    res.json({ success: true, message: `✅ Seeded ${SEED_SONGS.length} songs!` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.get('/api/admin/songs', adminCheck, async (req, res) => {
  try { const songs = await Song.find().sort({ rank: 1 }); res.json({ success: true, count: songs.length, data: songs }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.post('/api/admin/songs', adminCheck, async (req, res) => {
  try {
    const { title, artist, genre, file, rank, duration, cover, trending } = req.body;
    if (!title || !artist || !file) return res.status(400).json({ success: false, message: 'title, artist, file required' });
    const song = await Song.create({ title, artist, genre, file, rank: rank||0, duration: duration||0, cover: cover||'', trending: !!trending });
    res.status(201).json({ success: true, data: song });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
app.delete('/api/admin/songs/:id', adminCheck, async (req, res) => {
  try { await Song.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Deleted' }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Analytics
app.get('/api/analytics/top', async (req, res) => {
  try { const songs = await Song.find().sort({ plays: -1 }).limit(10).select('title artist plays'); res.json({ success: true, data: songs }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// ── START ──
mongoose.connect(process.env.MONGODB_URI)
  .then(() => { console.log('✅ MongoDB connected'); app.listen(PORT, () => console.log(`🎵 Port ${PORT}`)); })
  .catch(err => { console.error('❌', err.message); process.exit(1); });