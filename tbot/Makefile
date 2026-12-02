include $(TOPDIR)/rules.mk

PKG_NAME:=tbot-wrt
PKG_VERSION:=0.1.1
PKG_RELEASE:=1
PKG_LICENSE:=MIT Apache-2.0
PKG_MAINTAINER:=ja-pa <20402413+ja-pa@users.noreply.github.com>
PKG_BUILD_DEPENDS:=nlohmannjson
PKG_SOURCE:=tbot-$(PKG_VERSION).tar.gz
PKG_SOURCE_URL:=https://github.com/ja-pa/tbot/archive/refs/tags/v$(PKG_VERSION).tar.gz?
PKG_HASH:=2e5c9a11e7117a35c47d0d80e313252388edef662c510a14b5012cab8a876642
PKG_BUILD_DIR:=$(BUILD_DIR)/tbot-$(PKG_VERSION)
PKG_LICENSE_FILES:=LICENSE third_party/tiny2fa/LICENSE third_party/tiny2fa/include/google_pam/LICENSE third_party/qrcodegen/LICENSE.txt
# First-party code is MIT; bundled Google PAM code remains Apache-2.0.
# Backport the upstream MIT license to the pinned v0.1.1 source archive.

include $(INCLUDE_DIR)/package.mk
include $(INCLUDE_DIR)/cmake.mk

define Package/tbot-wrt
  SECTION:=utils
  CATEGORY:=Utilities
  URL:=https://github.com/ja-pa/tbot-wrt
  TITLE:=Telegram commands and notifications for OpenWrt
  DEPENDS:=+libcurl +libstdcpp +jshn +ubus +libmicrohttpd-no-ssl
endef

define Package/tbot-wrt-admin
  SECTION:=utils
  CATEGORY:=Utilities
  URL:=https://github.com/ja-pa/tbot-wrt
  TITLE:=Administration backend for tbot-wrt
  DEPENDS:=+tbot-wrt +rpcd +ubus +libstdcpp +libcurl
endef

define Package/tbot-wrt-admin/install
	$(INSTALL_DIR) $(1)/usr/libexec/rpcd
	$(INSTALL_BIN) $(PKG_INSTALL_DIR)/usr/libexec/tbot-wrt-admin $(1)/usr/libexec/tbot-wrt-admin
	$(INSTALL_BIN) $(CURDIR)/files/luci.tbot-wrt $(1)/usr/libexec/rpcd/luci.tbot-wrt
endef

define Package/tbot-wrt-admin/postinst
#!/bin/sh
if [ -z "$$IPKG_INSTROOT" ]; then
	/etc/init.d/rpcd reload
fi
exit 0
endef

define Package/tbot-wrt/description
 Telegram bot with router status commands, notifications and optional administration.
endef

define Package/tbot-wrt/conffiles
/etc/tbot-wrt/config.json
/etc/tbot-wrt/commands.json
/etc/tbot-wrt/scripts/status.sh
/etc/tbot-wrt/scripts/leases.sh
/etc/tbot-wrt/scripts/home.sh
/etc/tbot-wrt/scripts/wifi.sh
endef

CMAKE_OPTIONS += \
	-DTBOT_BUILD_OPENWRT_ADMIN=ON \
	-DTBOT_USE_SYSTEM_JSON=ON \
	-DBUILD_TESTING=OFF \
	-DCMAKE_BUILD_TYPE=MinSizeRel

define Package/tbot-wrt/install
	$(INSTALL_DIR) $(1)/usr/share/licenses/tbot-wrt
	$(CP) $(PKG_INSTALL_DIR)/usr/share/licenses/tbot/*.txt \
		$(1)/usr/share/licenses/tbot-wrt/
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_INSTALL_DIR)/usr/bin/tbot \
		$(1)/usr/bin/tbot
	$(LN) tbot $(1)/usr/bin/tbot-wrt
	$(INSTALL_BIN) $(PKG_INSTALL_DIR)/usr/bin/tbot-send \
		$(1)/usr/bin/tbot-send
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) $(CURDIR)/files/tbot-wrt.init \
		$(1)/etc/init.d/tbot-wrt
	$(INSTALL_DIR) $(1)/etc/tbot-wrt
	$(INSTALL_CONF) $(CURDIR)/files/config/config.json \
		$(1)/etc/tbot-wrt/config.json
	$(INSTALL_CONF) $(CURDIR)/files/config/commands.json \
		$(1)/etc/tbot-wrt/commands.json
	$(INSTALL_DIR) $(1)/etc/tbot-wrt/scripts
	$(INSTALL_BIN) $(CURDIR)/files/scripts/status.sh \
		$(1)/etc/tbot-wrt/scripts/status.sh
	$(INSTALL_BIN) $(CURDIR)/files/scripts/leases.sh \
		$(1)/etc/tbot-wrt/scripts/leases.sh
	$(INSTALL_BIN) $(CURDIR)/files/scripts/home.sh \
		$(1)/etc/tbot-wrt/scripts/home.sh
	$(INSTALL_BIN) $(CURDIR)/files/scripts/wifi.sh \
		$(1)/etc/tbot-wrt/scripts/wifi.sh
endef

$(eval $(call BuildPackage,tbot-wrt))
$(eval $(call BuildPackage,tbot-wrt-admin))
