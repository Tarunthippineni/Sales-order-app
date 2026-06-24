sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/core/UIComponent"
], function (Controller, History, UIComponent) {
    "use strict";

    return Controller.extend("com.tejh.salesorder.salesorder.controller.Detail", {
        
        onInit: function () {
            // Establish the Router as the lifecycle observer
            var oRouter = UIComponent.getRouterFor(this);
            oRouter.getRoute("RouteDetail").attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: function (oEvent) {
            var sSalesOrder = oEvent.getParameter("arguments").SalesOrder;
            var sPath = "/A_SalesOrder('" + sSalesOrder + "')";
            
            // Retrieve the current Element Binding of the view
            var oElementBinding = this.getView().getElementBinding();

            // Check if the view is already bound to this exact Sales Order
            if (oElementBinding && oElementBinding.getPath() === sPath) {
                /*
                 * BACKGROUND REFRESH (NO FLICKER)
                 * We are returning to the same order. Force the OData model to 
                 * fetch the latest data from the backend silently.
                 * Passing 'true' forces a cache bypass.
                 */
                oElementBinding.refresh(true);
            } else {
                /*
                 * FULL BINDING (FIRST VISIT)
                 * We are viewing a different order. Bind normally and 
                 * trigger the busy indicator while fetching.
                 */
                this.getView().bindElement({
                    path: sPath,
                    parameters: {
                        "$expand": "to_Item"
                    },
                    events: {
                        dataRequested: function () {
                            this.getView().setBusy(true);
                        }.bind(this),
                        dataReceived: function () {
                            this.getView().setBusy(false);
                        }.bind(this)
                    }
                });
            }
        },

        // --- BACK NAVIGATION LOGIC ---
        onNavBack: function () {
            var oHistory = History.getInstance();
            var sPreviousHash = oHistory.getPreviousHash();

            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                var oRouter = UIComponent.getRouterFor(this);
                oRouter.navTo("RouteView1", {}, true);
            }
        }
    });
});