import './style.css'
import dancerGif from './assets/animation (1).gif'
import rainGif from './assets/animation.gif'
import savageArt from './assets/savage.png'

type Song = {
  title: string
  artist: string
  src: string
  image: string
}

const cardArtPool = [dancerGif, rainGif, savageArt]

const musicModules = import.meta.glob('./music/*.{mp3,wav,ogg,m4a,flac}', {
  eager: true,
}) as Record<string, { default: string }>

const preloadedSongs: Song[] = Object.entries(musicModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([filePath, module], index) => {
    const fileName = filePath.split('/').pop() ?? 'Unknown Track'
    const cleanTitle = fileName.replace(/\.[^/.]+$/, '')

    return {
      title: cleanTitle,
      artist: 'Music Folder',
      src: module.default,
      image: cardArtPool[index % cardArtPool.length],
    }
  })

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('Could not find #app root element')
}

app.innerHTML = `
  <div class="bg-grid" aria-hidden="true"></div>
  <div class="aura aura-green" aria-hidden="true"></div>
  <div class="aura aura-purple" aria-hidden="true"></div>

  <main class="player-shell">
    <header class="player-header">
      <p class="eyebrow">Neon Audio Deck</p>
      <h1>Glow Player</h1>
      <p class="subtitle">Preloaded from src/music. You can still use Add Folder for extra local tracks.</p>
    </header>

    <section class="now-playing card">
      <div class="now-grid">
        <div>
          <p class="label">Now Playing</p>
          <h2 id="track-title">No song selected</h2>
          <p id="track-artist">Choose a track card to begin</p>
        </div>
        <div class="avatar-stack">
          <div class="avatar-wrap">
            <img class="avatar-gif" src="${dancerGif}" alt="Floating neon dancer" />
          </div>
          <div class="avatar-wrap">
            <img class="avatar-gif" src="${rainGif}" alt="Neon hooded street portrait" />
          </div>
        </div>
      </div>

      <div class="controls">
        <button id="prev-btn" class="control-btn" type="button" aria-label="Previous track">⏮</button>
        <button id="play-btn" class="control-btn primary" type="button" aria-label="Play">▶</button>
        <button id="next-btn" class="control-btn" type="button" aria-label="Next track">⏭</button>
      </div>

      <div class="sliders">
        <label for="seek">Progress</label>
        <input id="seek" type="range" min="0" max="100" value="0" />
        <div class="time-row">
          <span id="current-time">0:00</span>
          <span id="duration">0:00</span>
        </div>

        <label for="volume">Volume</label>
        <input id="volume" type="range" min="0" max="100" value="70" />
      </div>
    </section>

    <section class="library card">
      <div class="library-head">
        <h3>Song Cards</h3>
        <label class="folder-btn">
          Add Folder
          <input id="folder-input" type="file" webkitdirectory multiple />
        </label>
      </div>
      <div id="playlist" class="playlist"></div>
    </section>
  </main>
`

const audio = new Audio()
audio.preload = 'metadata'

const state = {
  songs: [...preloadedSongs],
  currentIndex: -1,
}

const playlist = document.querySelector<HTMLDivElement>('#playlist')
const titleEl = document.querySelector<HTMLHeadingElement>('#track-title')
const artistEl = document.querySelector<HTMLParagraphElement>('#track-artist')
const playBtn = document.querySelector<HTMLButtonElement>('#play-btn')
const prevBtn = document.querySelector<HTMLButtonElement>('#prev-btn')
const nextBtn = document.querySelector<HTMLButtonElement>('#next-btn')
const seekEl = document.querySelector<HTMLInputElement>('#seek')
const volumeEl = document.querySelector<HTMLInputElement>('#volume')
const currentTimeEl = document.querySelector<HTMLSpanElement>('#current-time')
const durationEl = document.querySelector<HTMLSpanElement>('#duration')
const folderInput = document.querySelector<HTMLInputElement>('#folder-input')

if (
  !playlist ||
  !titleEl ||
  !artistEl ||
  !playBtn ||
  !prevBtn ||
  !nextBtn ||
  !seekEl ||
  !volumeEl ||
  !currentTimeEl ||
  !durationEl ||
  !folderInput
) {
  throw new Error('Music player elements failed to initialize')
}

volumeEl.value = '70'
audio.volume = 0.7

const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds)) {
    return '0:00'
  }
  const minutes = Math.floor(seconds / 60)
  const remainder = Math.floor(seconds % 60)
  return `${minutes}:${String(remainder).padStart(2, '0')}`
}

const setPlayingVisuals = () => {
  const cards = playlist.querySelectorAll<HTMLButtonElement>('.song-card')
  cards.forEach((card) => {
    const isActive = Number(card.dataset.index) === state.currentIndex
    card.classList.toggle('active', isActive)
  })
}

const renderPlaylist = () => {
  playlist.innerHTML = ''

  if (state.songs.length === 0) {
    playlist.innerHTML = '<p class="empty">No songs loaded yet.</p>'
    return
  }

  state.songs.forEach((song, index) => {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'song-card'
    card.dataset.index = String(index)
    card.innerHTML = `
      <img class="song-cover" src="${song.image}" alt="${song.title} cover art" />
      <span class="song-title"></span>
      <span class="song-artist"></span>
    `
    card.querySelector<HTMLElement>('.song-title')!.textContent = song.title
    card.querySelector<HTMLElement>('.song-artist')!.textContent = song.artist

    card.addEventListener('click', () => {
      loadTrack(index, true)
    })

    playlist.appendChild(card)
  })

  setPlayingVisuals()
}

const updatePlayButton = () => {
  playBtn.textContent = audio.paused ? '▶' : '⏸'
  playBtn.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause')
}

const loadTrack = async (index: number, autoPlay = false) => {
  if (index < 0 || index >= state.songs.length) {
    return
  }

  state.currentIndex = index
  const song = state.songs[index]

  titleEl.textContent = song.title
  artistEl.textContent = song.artist
  audio.src = song.src
  seekEl.value = '0'
  currentTimeEl.textContent = '0:00'
  durationEl.textContent = '0:00'
  setPlayingVisuals()

  if (autoPlay) {
    try {
      await audio.play()
    } catch {
      // Ignore autoplay restrictions until user interacts again.
    }
  }

  updatePlayButton()
}

playBtn.addEventListener('click', async () => {
  if (state.currentIndex === -1 && state.songs.length > 0) {
    await loadTrack(0, true)
    return
  }

  if (audio.paused) {
    await audio.play()
  } else {
    audio.pause()
  }

  updatePlayButton()
})

prevBtn.addEventListener('click', async () => {
  if (state.songs.length === 0) {
    return
  }

  const nextIndex =
    state.currentIndex <= 0 ? state.songs.length - 1 : state.currentIndex - 1
  await loadTrack(nextIndex, true)
})

nextBtn.addEventListener('click', async () => {
  if (state.songs.length === 0) {
    return
  }

  const nextIndex =
    state.currentIndex >= state.songs.length - 1 ? 0 : state.currentIndex + 1
  await loadTrack(nextIndex, true)
})

audio.addEventListener('timeupdate', () => {
  if (!audio.duration) {
    return
  }

  const ratio = (audio.currentTime / audio.duration) * 100
  seekEl.value = String(ratio)
  currentTimeEl.textContent = formatTime(audio.currentTime)
})

audio.addEventListener('loadedmetadata', () => {
  durationEl.textContent = formatTime(audio.duration)
})

audio.addEventListener('ended', async () => {
  if (state.songs.length === 0) {
    return
  }

  const nextIndex =
    state.currentIndex >= state.songs.length - 1 ? 0 : state.currentIndex + 1
  await loadTrack(nextIndex, true)
})

seekEl.addEventListener('input', () => {
  if (!audio.duration) {
    return
  }

  const seekRatio = Number(seekEl.value) / 100
  audio.currentTime = seekRatio * audio.duration
})

volumeEl.addEventListener('input', () => {
  audio.volume = Number(volumeEl.value) / 100
})

folderInput.addEventListener('change', () => {
  const files = Array.from(folderInput.files ?? [])
  const audioFiles = files.filter((file) => file.type.startsWith('audio/'))

  if (audioFiles.length === 0) {
    return
  }

  const loadedSongs = audioFiles.map((file) => {
    const cleanName = file.name.replace(/\.[^/.]+$/, '')
    return {
      title: cleanName,
      artist: 'Local Folder',
      src: URL.createObjectURL(file),
      image: cardArtPool[Math.floor(Math.random() * cardArtPool.length)],
    }
  })

  state.songs = [...state.songs, ...loadedSongs]
  renderPlaylist()
})

renderPlaylist()
