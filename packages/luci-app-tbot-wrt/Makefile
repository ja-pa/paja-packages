include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-tbot-wrt
PKG_VERSION:=0.1.1
PKG_RELEASE:=1
PKG_LICENSE:=MIT
PKG_MAINTAINER:=ja-pa <20402413+ja-pa@users.noreply.github.com>

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-tbot-wrt
  PKGARCH:=all
  URL:=https://github.com/ja-pa/tbot-wrt
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LuCI configuration for Telegram bot
  DEPENDS:=+luci-base +tbot-wrt-admin
endef

define Build/Compile
endef

define Package/luci-app-tbot-wrt/install
	$(INSTALL_DIR) $(1)/usr/share/licenses/luci-app-tbot-wrt
	$(INSTALL_DATA) ./LICENSE $(1)/usr/share/licenses/luci-app-tbot-wrt/MIT.txt
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view
	$(INSTALL_DATA) ./htdocs/tbot-wrt.js $(1)/www/luci-static/resources/view/tbot-wrt.js
	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/menu.json $(1)/usr/share/luci/menu.d/luci-app-tbot-wrt.json
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/acl.json $(1)/usr/share/rpcd/acl.d/luci-app-tbot-wrt.json
endef

define Package/luci-app-tbot-wrt/postinst
#!/bin/sh
if [ -z "$$IPKG_INSTROOT" ]; then
	rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload
fi
exit 0
endef

define Package/luci-app-tbot-wrt/postrm
#!/bin/sh
if [ -z "$$IPKG_INSTROOT" ]; then
	rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload
fi
exit 0
endef

$(eval $(call BuildPackage,luci-app-tbot-wrt))
