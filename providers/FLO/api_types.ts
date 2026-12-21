// only the fields used by the provider are declared

export interface FloResponse<Data> {
	code: string;
	message: string;
	data?: Data;
}

export interface FloArtist {
	id: number;
	name: string;
}

export interface FloImage {
	size: number;
	url: string;
}

export interface FloLabel {
	labelId: number;
	labelNm: string;
}

export interface FloAlbum {
	id: number;
	title: string;
	artistList: FloArtist[];
	imgList: FloImage[];
	/** release date as `YYYYMMDD` */
	releaseYmd: string;
	albumType: string;
	/** distributor */
	agencyNm?: string;
	pline?: string;
	cline?: string;
	albumLabelList?: FloLabel[];
}

export interface FloTrack {
	id: number;
	name: string;
	/** duration as `mm:ss` */
	playTime?: string;
	diskId: string;
	trackNo: string;
	svcStreamingYn: 'Y' | 'N';
	artistList: FloArtist[];
}

export interface FloTrackList {
	list: FloTrack[];
}
