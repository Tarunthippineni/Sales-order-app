sap.ui.define([
    "sap/ui/core/UIComponent",
    "sap/ui/model/json/JSONModel"
], function (UIComponent, JSONModel) {
    "use strict";

    return UIComponent.extend("com.tejh.salesorder.salesorder.Component", {

        metadata: {
            manifest: "json"
        },

        init: function () {
            // 1. Call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // 2. CRITICAL FOR NAVIGATION: Initialize the router
            this.getRouter().initialize();

            // 3. RESTORE YOUR ORIGINAL CODE: Set the global app model
            var oAppModel = new JSONModel({ busy: false });
            this.setModel(oAppModel, "app");
        }
        
    });
});