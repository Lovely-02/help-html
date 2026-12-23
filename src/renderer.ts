import { normalize } from './options.js'
import { load } from './resources.js'
import type { HelpItem, HelpOptions, NormalizedHelpOptions, NormalizedTextStyle } from './types.js'

type TemplateValues = Record<string, string>
const STYLE_KEYS = ['menu', 'title', 'group', 'item', 'desc', 'footer'] as const

function itemAlign(align: NormalizedTextStyle['align']): string {
	if (align === 'center') return 'center'
	if (align === 'right') return 'flex-end'
	if (align === 'justify') return 'stretch'
	return 'flex-start'
}

function fill(template: string, values: TemplateValues): string {
	return Object.entries(values).reduce((result, [key, value]) => result.replaceAll(`{{${key}}}`, value), template)
}

function escHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;')
}

function escUrl(value: string): string {
	return value.replace(/["\\\r\n]/g, (character) => `\\${character}`)
}

const COMMAND_PREFIX_PATTERN = /^(\s*)([/#%*!.$~@>?+:-]+)(?=\S)([\s\S]*)$/

function formatItemName(name: string): string {
	const match = COMMAND_PREFIX_PATTERN.exec(name)
	if (!match) return escHtml(name)

	const [, leading, prefix, rest] = match
	return `${leading}<span class="item-prefix">${escHtml(prefix)}</span>${escHtml(rest)}`
}

function renderIcon(item: HelpItem): string {
	if (!item.icon) return ''
	return `<img class="item-icon-img" src="${escHtml(item.icon)}" alt="" />`
}

function fontFace(family: string, source: string, format: string): string {
	return `@font-face {
    font-family: "${family}";
    src: url("${escUrl(source)}") format("${format}");
    font-display: swap;
}`
}

function addStyle(values: TemplateValues, key: string, style: NormalizedTextStyle): void {
	values[`${key}-font-family`] =
		key === 'item' && style.fontFamily === 'HelpCustomFont'
			? 'var(--mono-font-family), HelpCustomFont'
			: style.fontFamily
	values[`${key}-color`] = style.color
	values[`${key}-size`] = style.size
	values[`${key}-align`] = style.align
	values[`${key}-weight`] = style.weight
	values[`${key}-shadow`] = style.shadow
	values[`${key}-line-height`] = style.lineHeight
	values[`${key}-letter-spacing`] = style.letterSpacing
	values[`${key}-opacity`] = String(style.opacity)
	values[`${key}-transform`] = style.transform
}

function padCount(value: number): string {
	return String(value).padStart(2, '0')
}

function stats(options: NormalizedHelpOptions): string {
	const groupCount = options.list.length
	if (groupCount === 0) return ''

	const itemCount = options.list.reduce((total, group) => total + (group.list?.length ?? 0), 0)
	return `<span class="help-stat-value">${padCount(groupCount)}</span> Groups <span class="help-stat-sep">/</span> <span class="help-stat-value">${padCount(itemCount)}</span> Items`
}

function groups(resources: ReturnType<typeof load>, options: NormalizedHelpOptions): string {
	return options.list
		.map((group) => {
			const list = group.list ?? []
			const items = list
				.map((item) =>
					fill(resources.item, {
						icon: renderIcon(item),
						name: formatItemName(item.name),
						desc: escHtml(item.desc ?? '')
					})
				)
				.join('')

			return fill(resources.group, {
				name: escHtml(group.name),
				desc: escHtml(group.desc ?? ''),
				items
			})
		})
		.join('')
}

function css(resources: ReturnType<typeof load>, options: NormalizedHelpOptions): string {
	const { theme } = options
	const backgroundImage = theme.backgroundImage ? `url("${escUrl(theme.backgroundImage)}")` : 'none'
	const values: TemplateValues = {
		'background-image': backgroundImage,
		'background-size': theme.backgroundSize,
		'background-position': theme.backgroundPosition,
		'header-align': itemAlign(theme.styles.title.align),
		'header-width': theme.styles.title.align === 'justify' ? '100%' : 'fit-content',
		'page-bg-color': theme.pageBgColor,
		'panel-border-color': theme.panelBorderColor,
		'accent-color': theme.accentColor,
		'muted-color': theme.mutedColor,
		'page-padding': theme.pagePadding,
		'container-padding': theme.containerPadding,
		'container-radius': theme.containerRadius,
		'cont-bg-color': theme.contBgColor,
		'cont-bg-blur': theme.contBgBlur,
		'panel-shadow': theme.panelShadow,
		'header-bg-color': theme.headerBgColor,
		'group-line-color': theme.groupLineColor,
		'row-bg-color-1': theme.rowBgColor1,
		'row-bg-color-2': theme.rowBgColor2,
		'item-border-color': theme.itemBorderColor,
		'item-radius': theme.itemRadius,
		'item-padding': theme.itemPadding,
		'group-gap': theme.groupGap,
		'item-gap': theme.itemGap,
		'header-margin-bottom': theme.headerMarginBottom,
		'header-padding-left': theme.headerPaddingLeft,
		'header-border-width': theme.headerBorderWidth,
		'group-heading-padding': theme.groupHeadingPadding,
		'group-heading-radius': theme.groupHeadingRadius,
		'group-heading-margin-bottom': theme.groupHeadingMarginBottom,
		'group-name-gap': theme.groupNameGap,
		'item-content-gap': theme.itemContentGap,
		'group-line-width': theme.groupLineWidth,
		'marker-color': theme.markerColor,
		'marker-size': theme.markerSize,
		'marker-ring-color': theme.markerRingColor,
		'marker-ring-size': theme.markerRingSize,
		'footer-margin-top': theme.footerMarginTop,
		'footer-padding-top': theme.footerPaddingTop,
		'footer-border-color': theme.footerBorderColor,
		'font-color': theme.fontColor,
		'font-size': theme.fontSize,
		columns: String(options.columns)
	}

	const faces = theme.font ? [fontFace('HelpCustomFont', theme.font, theme.fontFormat)] : []
	for (const key of STYLE_KEYS) {
		const style = theme.styles[key]
		addStyle(values, key, style)
		if (style.fontSource && style.fontFamily !== 'HelpCustomFont') {
			faces.push(fontFace(style.fontFamily, style.fontSource, style.fontFormat))
		}
	}
	values['font-faces'] = faces.join('\n\n')
	return fill(resources.style, values)
}

export function render(input: HelpOptions = {}): string {
	const options = normalize(input)
	const resources = load()

	return fill(resources.document, {
		theme: options.theme.mode,
		'has-bg': options.theme.backgroundImage ? 'image' : 'none',
		'has-panel': options.theme.contBgColor.toLowerCase() !== 'transparent' ? 'true' : 'false',
		'has-head-bg': options.theme.headerBgColor.toLowerCase() !== 'transparent' ? 'true' : 'false',
		'title-align': options.theme.styles.title.align,
		columns: String(options.columns),
		title: escHtml(options.title),
		menu: escHtml(options.theme.commandMenu),
		stats: stats(options),
		style: css(resources, options),
		groups: groups(resources, options),
		footer: escHtml(options.theme.pageFooter)
	})
}
