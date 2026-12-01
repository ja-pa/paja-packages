# SPDX-License-Identifier: MIT

include $(TOPDIR)/rules.mk

PKG_NAME:=pauseproxy
PKG_VERSION:=0.1.0
PKG_RELEASE:=7

PKG_SOURCE_VERSION:=80eae83c19516d1632aff03b2ea5734b03f25f4b
PKG_SOURCE:=pauseproxy-$(PKG_SOURCE_VERSION).tar.gz
PKG_SOURCE_URL:=https://codeload.github.com/ja-pa/PauseProxy/tar.gz/$(PKG_SOURCE_VERSION)?
PKG_HASH:=e1de2843441b47e1e3dba1a53c94bd64feaa0b850efc2a40b1a0a39481b4d372
PKG_BUILD_DIR:=$(BUILD_DIR)/PauseProxy-$(PKG_SOURCE_VERSION)

PKG_MAINTAINER:=ja-pa <20402413+ja-pa@users.noreply.github.com>
# First-party code is MIT; statically linked dependencies retain their licenses.
PKG_LICENSE:=MIT BSD-2-Clause BSD-3-Clause Apache-2.0
PKG_LICENSE_FILES:=LICENSE THIRD_PARTY_NOTICES.txt
PKG_BUILD_DEPENDS:=golang/host
PKG_BUILD_PARALLEL:=1
PKG_BUILD_FLAGS:=no-mips16

GO_PKG:=pauseproxy
GO_PKG_BUILD_PKG:=pauseproxy/cmd/pauseproxy
# The application embeds these assets; the Go helper otherwise copies Go files only.
GO_PKG_INSTALL_EXTRA:=web/.*
GO_INCLUDE_DIR?=$(TOPDIR)/feeds/packages/lang/golang/

include $(INCLUDE_DIR)/package.mk
include $(GO_INCLUDE_DIR)golang-package.mk

define Package/pauseproxy
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Web Servers/Proxies
  TITLE:=Selective HTTPS proxy with browsing time budgets
  URL:=https://github.com/ja-pa/PauseProxy
  DEPENDS:=$(GO_ARCH_DEPENDS) +ca-bundle
endef

define Package/pauseproxy/description
 Selective HTTPS proxy with per-user browsing budgets and a web interface.
 Configure JSON, bootstrap the CA, then enable the service in UCI.
endef

define Package/pauseproxy/conffiles
/etc/pauseproxy/config.json
/etc/config/pauseproxy
endef

define Package/pauseproxy/install
	$(INSTALL_DIR) $(1)/usr/bin $(1)/etc/init.d $(1)/etc/config $(1)/etc/pauseproxy $(1)/lib/upgrade/keep.d
	# Turris generates per-file checksums before creating the control directory.
	$(INSTALL_DIR) $(1)/CONTROL
	chmod 0700 $(1)/etc/pauseproxy
	$(call GoPackage/Package/Install/Bin,$(1))
	$(INSTALL_BIN) ./files/pauseproxy.init $(1)/etc/init.d/pauseproxy
	$(INSTALL_CONF) ./files/config.json $(1)/etc/pauseproxy/config.json
	$(INSTALL_CONF) ./files/pauseproxy.config $(1)/etc/config/pauseproxy
	$(INSTALL_DATA) ./files/keep $(1)/lib/upgrade/keep.d/pauseproxy
	$(INSTALL_DIR) $(1)/usr/share/licenses/pauseproxy
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/LICENSE $(PKG_BUILD_DIR)/THIRD_PARTY_NOTICES.txt \
		$(1)/usr/share/licenses/pauseproxy/
endef

$(eval $(call GoBinPackage,pauseproxy))
$(eval $(call BuildPackage,pauseproxy))
