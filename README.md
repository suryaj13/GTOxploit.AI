# GTOxploit.AI

A sophisticated heads-up poker training platform designed to help players master GTO (Game Theory Optimal) and exploitative strategies through AI-powered coaching and gameplay.

## 🎯 Overview

GTOxploit.AI is a modern poker training application that provides:
- **Heads-up poker gameplay** against AI opponents with different playing styles
- **Real-time AI coaching** and strategy analysis
- **Multiple bot personalities** (Tight-Aggressive, Loose-Aggressive, GTO Pro, etc.)
- **Professional poker interface** with modern card design and smooth animations
- **Action history tracking** to analyze gameplay patterns

## 🚀 Features

### Core Gameplay
- **Heads-up No-Limit Hold'em** poker simulation
- **5 distinct AI opponents** with unique playing styles:
  - **Tight-Passive (Nit)**: Conservative, easy to bluff
  - **Loose-Passive (Calling Station)**: Calls frequently, never bluffs
  - **Tight-Aggressive (TAG)**: Selective but aggressive
  - **Loose-Aggressive (LAG/Maniac)**: Many hands with constant pressure
  - **GTO Pro**: Mathematically optimal balanced play

### Training Features
- **Real-time strategy coaching** with exploitation guides
- **Action history sidebar** showing recent bot decisions
- **Professional poker table interface** with proper positioning
- **Modern card design** with colored suits and clean styling
- **Responsive gameplay controls** with bet sizing and action buttons

### Technical Features
- **Real-time updates** via WebSocket connection
- **Advanced hand evaluation** engine
- **Sophisticated bot AI** with multiple decision-making algorithms
- **Clean, modern UI** built with Next.js and Tailwind CSS
- **Professional poker engine** with proper game logic

## 🛠️ Technology Stack

### Frontend
- **Next.js 15** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **shadcn/ui** - UI components
- **WebSocket** - Real-time communication

### Backend
- **FastAPI** - Python web framework
- **WebSocket** - Real-time game updates
- **Advanced AI engine** - Bot decision making
- **Comprehensive poker engine** - Game logic and hand evaluation

## 📦 Installation & Setup

### Prerequisites
- **Node.js 18+** and npm/pnpm
- **Python 3.11+** and pip

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The frontend will be available at `http://localhost:3001` (or next available port)

### Backend Setup
```bash
cd backend
pip install -r requirements.txt
python simple_server.py
```
The backend API will be available at `http://localhost:8000`

### Quick Start
1. Start the backend server (runs on port 8000)
2. Start the frontend development server (runs on port 3001)
3. Navigate to `http://localhost:3001` in your browser
4. Enter your name and select an AI opponent
5. Click "Start Training Session" to begin

## 🎮 How to Play

### Game Setup
1. **Enter your name** in the player name field
2. **Select an AI opponent** from the dropdown menu
3. **Review the strategy guide** for tips on exploiting each bot type
4. **Click "Start Training Session"** to begin

### Gameplay
- **Action buttons** appear when it's your turn
- **Call, Raise, or Fold** based on your hand strength and strategy
- **Bot actions are automatic** with realistic timing delays
- **View action history** in the sidebar to track game flow
- **Use strategy coaching** to learn optimal exploitation techniques

### Controls
- **New Hand**: Start a fresh hand with new cards
- **Reset Game**: Return to setup screen to change opponents
- **GTO Coach**: Access AI coaching recommendations (coming soon)

## 🏗️ Architecture

### Project Structure
```
GTOxploit.AI/
├── frontend/                 # Next.js React application
│   ├── app/                 # Next.js app router
│   │   ├── components/          # React components
│   │   │   ├── ui/             # shadcn/ui components
│   │   │   ├── poker-table.tsx # Main game interface
│   │   │   ├── game-setup.tsx  # Game configuration
│   │   │   └── action-*.tsx    # Game controls
│   │   ├── contexts/           # React context providers
│   │   ├── lib/               # Utility functions
│   │   └── styles/            # CSS styles
│   │
│   └── backend/                # Python FastAPI server
│       ├── app/
│       │   ├── ai/            # Bot AI implementations
│       │   ├── engine/        # Poker game engine
│       │   ├── models/        # Data models
│       │   └── main.py        # FastAPI application
│       └── simple_server.py   # Production server
│
└── README.md
```

### API Endpoints
- `POST /games` - Create new game
- `POST /games/{id}/join` - Join game as player
- `POST /games/{id}/start` - Start new hand
- `GET /games/{id}` - Get game state
- `POST /games/{id}/action/{player_id}` - Process player action
- `WebSocket /ws/{game_id}` - Real-time updates

### Game Engine Components
- **DeckManager**: Card deck handling and shuffling
- **HandEvaluator**: Poker hand ranking and comparison
- **GameEngine**: Main game logic and state management
- **BotAI**: Advanced AI decision making with multiple personalities

## 🧠 AI Bot Personalities

### Tight-Passive (Nit/Rock)
- **Strategy**: Plays very few hands, avoids confrontation
- **Exploitation**: Bluff frequently, they fold to aggression
- **When they bet**: They usually have strong hands

### Loose-Passive (Calling Station)
- **Strategy**: Plays many hands, calls frequently, rarely raises
- **Exploitation**: Never bluff, bet for value with strong hands
- **Characteristic**: They'll call with almost anything

### Tight-Aggressive (TAG)
- **Strategy**: Selective hand choice but aggressive betting
- **Exploitation**: Respect their aggression, avoid confrontation without strong hands
- **Balance**: Solid, fundamentally sound play

### Loose-Aggressive (LAG/Maniac)
- **Strategy**: Plays many hands with constant pressure
- **Exploitation**: Call down with decent hands, let them bluff into your strong hands
- **Characteristic**: High bluff frequency

### GTO Pro
- **Strategy**: Mathematically optimal balanced play
- **Exploitation**: Hardest to exploit, plays near-perfect strategy
- **Challenge**: Best training for advanced players

## 🎯 Training Goals

### For Beginners
- Learn basic poker fundamentals
- Understand position and hand selection
- Practice against predictable opponents (Tight-Passive, Loose-Passive)

### For Intermediate Players
- Master exploitation techniques
- Learn to adapt to different opponent types
- Practice aggressive play against LAG opponents

### For Advanced Players
- Challenge yourself against GTO Pro
- Refine balanced strategy
- Perfect heads-up specific tactics

## 🔧 Development

### Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

### Running Tests
```bash
# Frontend tests
cd frontend
npm test

# Backend tests
cd backend
python -m pytest
```

### Code Style
- **Frontend**: ESLint + Prettier configuration
- **Backend**: Black + isort for Python formatting
- **TypeScript**: Strict mode enabled
- **Python**: Type hints encouraged

## 📊 Roadmap

### Upcoming Features
- [ ] **Tournament mode** with multiple opponents
- [ ] **Hand analysis tools** with equity calculations
- [ ] **Statistics tracking** and performance analytics
- [ ] **Custom bot creation** with adjustable parameters
- [ ] **Mobile responsive design** for tablet play
- [ ] **Replay system** to review past hands
- [ ] **Advanced coaching AI** with real-time suggestions

### Performance Improvements
- [ ] **WebSocket optimization** for faster updates
- [ ] **Advanced hand evaluation** algorithms
- [ ] **Machine learning** bot improvements
- [ ] **Database integration** for persistent statistics

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Support

For questions, bug reports, or feature requests:
- **GitHub Issues**: Use the issue tracker
- **Documentation**: Check the wiki for detailed guides
- **Community**: Join discussions in the repository

## 🏆 Acknowledgments

- Built with modern web technologies and best practices
- Poker engine inspired by professional poker software
- AI algorithms based on game theory optimal strategies
- UI/UX designed for optimal poker training experience

---

**GTOxploit.AI** - Master the art of poker through intelligent training and AI-powered coaching.