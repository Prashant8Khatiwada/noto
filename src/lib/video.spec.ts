import { describe, expect, it } from 'vitest';
import { runsFor, videoOf } from './video.js';

const src = (url: string) => videoOf(url)?.src ?? null;
const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0';

describe('links that are videos', () => {
	it('knows every way YouTube writes one', () => {
		for (const url of [
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
			'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ',
			'https://youtu.be/dQw4w9WgXcQ?si=abc',
			'https://www.youtube.com/shorts/dQw4w9WgXcQ',
			'https://youtube.com/live/dQw4w9WgXcQ',
			'https://www.youtube.com/embed/dQw4w9WgXcQ'
		])
			expect(src(url), url).toBe(yt);
		expect(src('https://youtu.be/dQw4w9WgXcQ?t=1m30s')).toBe(`${yt}&start=90`);
		expect(src('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95')).toBe(`${yt}&start=95`);
		expect(src('https://www.youtube.com/playlist?list=PLabcdefghij12')).toBe(
			'https://www.youtube-nocookie.com/embed/videoseries?list=PLabcdefghij12&autoplay=1&rel=0'
		);
	});
	it('knows the other sites', () => {
		expect(src('https://vimeo.com/76979871')).toContain('player.vimeo.com/video/76979871?');
		expect(src('https://vimeo.com/76979871/abcdef1234')).toContain('h=abcdef1234');
		expect(src('https://www.loom.com/share/0281766fa2d04bb788eaf19e65135184')).toContain(
			'loom.com/embed/0281766fa2d04bb788eaf19e65135184'
		);
		expect(src('https://www.ted.com/talks/some_talk')).toBe(
			'https://embed.ted.com/talks/some_talk'
		);
		expect(src('https://streamable.com/moo')).toBe('https://streamable.com/e/moo?autoplay=1');
	});
	it('plays a file as it is', () => {
		expect(videoOf('https://cdn.example.com/a/talk.MP4?x=1')).toEqual({
			site: 'cdn.example.com',
			src: 'https://cdn.example.com/a/talk.MP4?x=1',
			file: true
		});
	});
	it('leaves everything else alone', () => {
		for (const url of [
			'https://www.youtube.com/@somebody',
			'https://www.youtube.com/watch?v=short',
			'https://vimeo.com/blog',
			'https://streamable.com/login',
			'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
			'https://docs.python.org/3/',
			'javascript:alert(1)//a.mp4',
			'/files/a.mp4',
			'talk.mp4'
		])
			expect(videoOf(url), url).toBeNull();
	});
	it('writes how long one is', () => {
		expect([runsFor(62), runsFor(3723), runsFor(5)]).toEqual(['1:02', '1:02:03', '0:05']);
	});
});
