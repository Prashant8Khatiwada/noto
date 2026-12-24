<script lang="ts">
	// The picture for a name in road-icons.ts.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import Camera from '@lucide/svelte/icons/camera';
	import CodeXml from '@lucide/svelte/icons/code-xml';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import Flag from '@lucide/svelte/icons/flag';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Hammer from '@lucide/svelte/icons/hammer';
	import Headphones from '@lucide/svelte/icons/headphones';
	import Heart from '@lucide/svelte/icons/heart';
	import House from '@lucide/svelte/icons/house';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Mountain from '@lucide/svelte/icons/mountain';
	import Palette from '@lucide/svelte/icons/palette';
	import PartyPopper from '@lucide/svelte/icons/party-popper';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plane from '@lucide/svelte/icons/plane';
	import Play from '@lucide/svelte/icons/play';
	import Rocket from '@lucide/svelte/icons/rocket';
	import Star from '@lucide/svelte/icons/star';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Users from '@lucide/svelte/icons/users';
	import Utensils from '@lucide/svelte/icons/utensils';
	import Wallet from '@lucide/svelte/icons/wallet';
	import type { RoadIconName } from '#lib/road-icons.js';

	let { name, class: cls = 'size-4.5' }: { name: RoadIconName; class?: string } = $props();
	const pictures: Record<RoadIconName, typeof Flag> = {
		flag: Flag,
		star: Star,
		heart: Heart,
		idea: Lightbulb,
		book: BookOpen,
		study: GraduationCap,
		code: CodeXml,
		build: Hammer,
		write: Pencil,
		art: Palette,
		music: Headphones,
		camera: Camera,
		watch: Play,
		talk: MessageCircle,
		people: Users,
		work: Briefcase,
		money: Wallet,
		health: Dumbbell,
		food: Utensils,
		home: House,
		plane: Plane,
		mountain: Mountain,
		place: MapPin,
		launch: Rocket,
		party: PartyPopper,
		trophy: Trophy
	};
	const Picture = $derived(pictures[name]);
</script>

<Picture class={cls} strokeWidth={1.75} />
