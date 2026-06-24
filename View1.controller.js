sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/UIComponent"
], function (Controller, JSONModel, MessageToast, MessageBox, Filter, FilterOperator, UIComponent) {
    "use strict";

    return Controller.extend("com.tejh.salesorder.salesorder.controller.View1", {
        onInit: function () {
            // Include our smart refresh flag in the global app model
            var oAppModel = new JSONModel({ 
                busy: false,
                requiresRefresh: false 
            });
            this.getView().setModel(oAppModel, "app");
            this._selectedRowPath = null;

            // Intercept routing to this view
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.getRoute("RouteView1").attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            var oODataModel = this.getView().getModel();
            var oAppModel = this.getView().getModel("app");

            // 1. GARBAGE COLLECTION: Erase any ghost edits left behind by the browser back button
            if (oODataModel && oODataModel.hasPendingChanges()) {
                oODataModel.resetChanges();
            }

            // 2. SMART REFRESH: Only trigger a backend GET request if data was modified
            if (oAppModel.getProperty("/requiresRefresh") === true) {
                var oTableBinding = this.byId("salesOrderTable").getBinding("items");
                if (oTableBinding) {
                    oTableBinding.refresh();
                }
                // Reset the flag
                oAppModel.setProperty("/requiresRefresh", false);
            }
            
            // Clear selection state
            this.byId("salesOrderTable").removeSelections(true);
            this._selectedRowPath = null;
        },

        onSelectionChange: function (oEvent) {
            var oItem = oEvent.getParameter("listItem");
            this._selectedRowPath = oItem ? oItem.getBindingContext().getPath() : null;
        },

        onSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("query");
            var aFilters = [];
            
            if (sQuery && sQuery.length > 0) {
                var filterOrder = new Filter("SalesOrder", FilterOperator.EQ, sQuery);
                var filterSoldTo = new Filter("SoldToParty", FilterOperator.EQ, sQuery);
                var filterPO = new Filter("PurchaseOrderByCustomer", FilterOperator.EQ, sQuery);
                aFilters.push(new Filter({ filters: [filterOrder, filterSoldTo, filterPO], and: false }));
            }
            
            this.byId("salesOrderTable").getBinding("items").filter(aFilters, "Application");
        },

        onRefresh: function () {
            this.byId("salesOrderTable").getBinding("items").refresh();
            MessageToast.show("Data Refreshed");
        },

        onRowPress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            if (!oContext) return;

            var sSalesOrder = oContext.getProperty("SalesOrder");
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("RouteDetail", { SalesOrder: sSalesOrder });
        },

        onOpenCreateDialog: function () {
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("RouteCreate");
        },

        onOpenEditDialog: function () {
            if (!this._selectedRowPath) {
                MessageBox.warning("Please select a row to edit.");
                return;
            }
            var sEncodedPath = encodeURIComponent(this._selectedRowPath);
            var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("RouteEdit", { OrderPath: sEncodedPath });
        }
    });
});