include $(TOPDIR)/rules.mk

PKG_NAME:=mediawrt
PKG_VERSION:=0.2.0
PKG_RELEASE:=1
PKG_SOURCE_VERSION:=22886d7d678b8124b404e50c63eb1b4dabe902f4
PKG_SOURCE:=$(PKG_NAME)-$(PKG_SOURCE_VERSION).tar.gz
PKG_SOURCE_URL:=https://codeload.github.com/ja-pa/mediawrt/tar.gz
PKG_SOURCE_URL_FILE:=$(PKG_SOURCE_VERSION)
PKG_HASH:=787d167dfd34b181921622443595168907ff44a69b6bc3be09bea200cb302cf8
PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)-$(PKG_SOURCE_VERSION)
PKG_LICENSE:=MIT
PKG_LICENSE_FILES:=LICENSE THIRD_PARTY.md

include $(INCLUDE_DIR)/package.mk

define Package/mediawrt
  SECTION:=multimedia
  CATEGORY:=Multimedia
  TITLE:=MediaWrt web media library
  URL:=https://github.com/ja-pa/mediawrt
  PKGARCH:=all
  DEPENDS:=+python3 +python3-ctypes +python3-sqlite3
endef

define Build/Compile
endef

define Package/mediawrt/conffiles
/etc/mediawrt/config.json
endef

define Package/mediawrt/install
	# Turris records per-file checksums before creating CONTROL.
	$(INSTALL_DIR) $(1)/CONTROL
	$(INSTALL_DIR) $(1)/usr/bin $(1)/etc/mediawrt $(1)/usr/share/licenses/mediawrt
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/mediawrt.py $(1)/usr/bin/mediawrt
	$(INSTALL_CONF) $(PKG_BUILD_DIR)/config.example.json $(1)/etc/mediawrt/config.json
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/LICENSE $(PKG_BUILD_DIR)/THIRD_PARTY.md $(1)/usr/share/licenses/mediawrt/
endef

$(eval $(call BuildPackage,mediawrt))
