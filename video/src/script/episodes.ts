import type { EpisodeScript } from './types'
// @zerog-episode-imports

/** The series in playback order; compilation, transcript, and upload kits all follow it. */
export const episodes: EpisodeScript[] = [
  // @zerog-episode-list
]

/** How an episode is labelled on screen and in upload kits: `EP1`, or its custom badge. */
export const episodeTag = (episode: { number: number; badge?: string }) => episode.badge ?? `EP${episode.number}`
