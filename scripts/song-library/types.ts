export type Candidate = {
  title: string;
  artist: string;
  chartYear: number;
};

export type LibrarySong = {
  title: string;
  artist: string;
  releaseDate: string;
  previewUrl: string;
  tags: string[];
};

export type ITunesResult = {
  trackName: string;
  artistName: string;
  releaseDate: string;
  previewUrl?: string;
  primaryGenreName?: string;
};
