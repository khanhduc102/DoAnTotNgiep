// Theme antd sinh từ tokens.js (không viết giá trị riêng ở đây)
import { colors, control, font, layout, motion, radius, shadow, space, statusTones } from './tokens'

const seconds = (ms) => `${parseInt(ms, 10) / 1000}s`

export const antdTheme = {
  token: {
    colorPrimary: colors.primary,
    colorInfo: colors.primary,
    colorLink: colors.primary,
    colorLinkHover: colors.primaryHover,
    colorSuccess: statusTones.success.fg,
    colorWarning: statusTones.pending.fg,
    colorError: statusTones.danger.fg,
    // Nền, viền khung thông báo lấy từ tông trạng thái (antd tự sinh từ màu chữ sẽ ra nền xám đục)
    colorSuccessBg: statusTones.success.bg,
    colorSuccessBorder: statusTones.success.border,
    colorWarningBg: statusTones.pending.bg,
    colorWarningBorder: statusTones.pending.border,
    colorErrorBg: statusTones.danger.bg,
    colorErrorBorder: statusTones.danger.border,
    colorInfoBg: statusTones.info.bg,
    colorInfoBorder: statusTones.info.border,
    colorText: colors.text,
    colorTextHeading: colors.text,
    colorTextSecondary: colors.textSecondary,
    colorTextTertiary: colors.textSecondary,
    colorTextDescription: colors.textSecondary,
    colorTextLabel: colors.text,
    colorTextPlaceholder: colors.textPlaceholder,
    colorIcon: colors.textSecondary,
    colorBgLayout: colors.bg,
    colorBgContainer: colors.surface,
    colorFillAlter: colors.surfaceMuted,
    colorBorder: colors.borderStrong,
    colorBorderSecondary: colors.border,
    colorSplit: colors.border,

    fontFamily: font.family,
    fontSize: font.size.body,
    fontSizeSM: font.size.small,
    fontSizeLG: font.size.large,
    fontSizeHeading1: font.size.h1,
    fontSizeHeading2: font.size.h2,
    fontSizeHeading3: font.size.h3,
    fontSizeHeading4: font.size.body,
    fontSizeHeading5: font.size.body,
    lineHeight: font.lineHeight,
    lineHeightHeading1: font.lineHeightHeading,
    lineHeightHeading2: font.lineHeightHeading,
    lineHeightHeading3: font.lineHeightHeading,
    fontWeightStrong: font.weight.semibold,

    borderRadius: radius,
    borderRadiusLG: radius,
    borderRadiusSM: radius,
    borderRadiusXS: radius / 2, // riêng ô tích nhỏ 16px
    borderRadiusOuter: radius,

    controlHeight: control.height,
    controlHeightLG: control.height,
    controlHeightSM: control.heightSmall,

    boxShadow: shadow.raised,
    boxShadowSecondary: shadow.raised,
    boxShadowTertiary: shadow.card,

    motionDurationFast: seconds(motion.fast),
    motionDurationMid: seconds(motion.base),
    motionDurationSlow: seconds(motion.base),
    motionEaseOut: motion.easing,
  },
  components: {
    Layout: {
      headerBg: colors.surface,
      headerHeight: layout.headerHeight,
      headerPadding: 0,
      headerColor: colors.text,
      siderBg: colors.surface,
      bodyBg: colors.bg,
      footerBg: colors.bg,
      footerPadding: 0,
    },
    Menu: {
      itemBg: colors.surface,
      itemColor: colors.text,
      itemHoverBg: colors.surfaceMuted,
      itemHoverColor: colors.text,
      itemSelectedBg: colors.primarySoft,
      itemSelectedColor: colors.primary,
      itemHeight: control.height,
      itemBorderRadius: radius,
      itemMarginInline: 0,
      iconMarginInlineEnd: space.md,
      iconSize: 20,
      collapsedIconSize: 20,
      activeBarBorderWidth: 0,
    },
    Button: {
      fontWeight: font.weight.semibold,
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
      contentFontSize: font.size.body,
      paddingInline: 20,
    },
    Card: {
      headerFontSize: font.size.h3,
      headerHeight: 56,
    },
    Table: {
      headerBg: colors.surfaceMuted,
      headerColor: colors.textSecondary,
      headerSplitColor: 'transparent',
      rowHoverBg: colors.bg,
      borderColor: colors.border,
      cellPaddingBlock: 14,
    },
    Tabs: {
      itemColor: colors.textSecondary,
      itemSelectedColor: colors.primary,
      itemHoverColor: colors.text,
      inkBarColor: colors.primary,
      titleFontSize: font.size.body,
    },
    Form: {
      labelColor: colors.text,
      labelFontSize: font.size.body,
      verticalLabelPadding: '0 0 6px',
      itemMarginBottom: 20,
    },
    Modal: {
      titleFontSize: font.size.h2,
    },
    Drawer: {
      footerPaddingBlock: 16,
    },
    Descriptions: {
      labelColor: colors.textSecondary,
      titleColor: colors.text,
    },
    Typography: {
      titleMarginBottom: 0,
      titleMarginTop: 0,
    },
    Alert: {
      withDescriptionPadding: 16,
    },
    Message: {
      contentPadding: '10px 16px',
    },
  },
}

// Theme phụ cho nút hành động chính (màu nhấn): bọc <ConfigProvider theme={accentTheme}>
export const accentTheme = {
  token: { colorPrimary: colors.accent, colorPrimaryHover: colors.accentHover, colorPrimaryActive: colors.accentHover },
}
