<script lang="ts">
	let { index }: { index: number } = $props();
	const paths = [
		'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
		'M3 20V9l9-6 9 6v11H3M8 20v-8h8v8M8 12l8 8m-8 0 8-8',
		'M12 2C7 2 4 12 4 15a8 7 0 0 0 16 0C20 12 17 2 12 2Z',
		'M3 11q9 4 18 0-1 10-9 10T3 11M7 10q0-7 5-7t5 7M9 12l3-3 3 3',
		'M5 22L18 3M8 17Q1 16 4 10Q10 12 8 17M12 11Q5 10 9 4Q14 7 12 11M9 17Q14 12 18 17Q13 22 9 17M13 11Q18 6 22 10Q18 15 13 11',
		'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
		'M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1',
		'M2 5h13v12H8M4 17H2V5M15 9h4l3 4v4h-2M15 17h1M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
		'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
		'M4 18h16l-2-4V9a6 6 0 0 0-12 0v5zM10 21h4',
		'M6 4h13M6 9h13M6 4q13 0 6 9H6l9 8',
		'M12 3L2 21h20zM12 10v4m0 3v.4',
		'M12 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M4 21v-2a8 5 0 0 1 16 0v2',
		'M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6'
	];
</script>

<svg
	aria-hidden="true"
	width="19"
	height="19"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.7"
	stroke-linecap="round"
	stroke-linejoin="round"
>
	<path d={paths[index]} />
</svg>
