sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, History, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("com.tejh.salesorder.salesorder.controller.Create", {
        
        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteCreate").attachPatternMatched(this._onRouteMatched, this);
            this._initializeModel();
        },

        _onRouteMatched: function () {
            this._initializeModel(); // Fresh reset whenever entering the page
        },

        _initializeModel: function () {
            var oData = {
                Header: {
                    SalesOrderType: "OR", 
                    SalesOrganization: "", 
                    DistributionChannel: "",
                    OrganizationDivision: "", 
                    SoldToParty: "", 
                    RequestedDeliveryDate: null,
                    PurchaseOrderByCustomer: "" // Unified technical OData property name
                },
                Items: [] 
            };
            var oModel = new JSONModel(oData);
            this.getView().setModel(oModel, "create");
        },

        onAddItem: function () {
            var oModel = this.getView().getModel("create");
            var aItems = oModel.getProperty("/Items");
            
            // Generate standard incrementing item numbers (10, 20, 30...)
            var iNextItemNo = 10;
            if (aItems.length > 0) {
                var iLast = parseInt(aItems[aItems.length - 1].SalesOrderItem, 10);
                if (!isNaN(iLast)) {
                    iNextItemNo = iLast + 10;
                }
            }

            aItems.push({ 
                SalesOrderItem: iNextItemNo.toString(),
                Material: "", 
                SalesOrderItemText: "",
                RequestedQuantity: "1", 
                RequestedQuantityUnit: "EA" 
            });
            oModel.setProperty("/Items", aItems);
        },

        onDeleteSelectedItems: function () {
            var oTable = this.byId("createItemsTable");
            var aSelectedContexts = oTable.getSelectedContexts();
            
            if (aSelectedContexts.length === 0) {
                MessageToast.show("Select at least one item to delete.");
                return;
            }

            var oModel = this.getView().getModel("create");
            var aItems = oModel.getProperty("/Items");

            var aIndices = aSelectedContexts.map(function(oContext) {
                return parseInt(oContext.getPath().split("/").pop(), 10);
            }).sort(function(a, b) { return b - a; });

            aIndices.forEach(function(iIndex) {
                aItems.splice(iIndex, 1);
            });

            oModel.setProperty("/Items", aItems);
            oTable.removeSelections(true);
        },

        onCreateSubmit: function () {
            var oData = this.getView().getModel("create").getData();
            var oODataModel = this.getOwnerComponent().getModel();

            if (!oData.Header.SalesOrganization || !oData.Header.SoldToParty) {
                MessageBox.error("Please fill all required header fields.");
                return;
            }

            // Constructing Deep Insert Payload
            var oPayload = {
                SalesOrderType: oData.Header.SalesOrderType,
                SalesOrganization: oData.Header.SalesOrganization,
                DistributionChannel: oData.Header.DistributionChannel,
                OrganizationDivision: oData.Header.OrganizationDivision,
                SoldToParty: oData.Header.SoldToParty,
                // FIXED: Explicitly map the correct model property to the backend parameter
                PurchaseOrderByCustomer: oData.Header.PurchaseOrderByCustomer, 
                to_Item: []
            };

            if (oData.Header.RequestedDeliveryDate) {
                oPayload.RequestedDeliveryDate = new Date(oData.Header.RequestedDeliveryDate);
            }

            oData.Items.forEach(function(item) {
                if (item.Material) {
                    oPayload.to_Item.push({
                        SalesOrderItem: item.SalesOrderItem,
                        Material: item.Material,
                        SalesOrderItemText: item.SalesOrderItemText,
                        RequestedQuantity: item.RequestedQuantity.toString(),
                        RequestedQuantityUnit: item.RequestedQuantityUnit
                    });
                }
            });

            this.getView().setBusy(true);
            
            oODataModel.create("/A_SalesOrder", oPayload, {
                success: function (oData) {
                    this.getView().setBusy(false);
                    
                    // Trigger automatic table refresh on View1
                    if (this.getView().getModel("app")) {
                        this.getView().getModel("app").setProperty("/requiresRefresh", true);
                    }
                    
                    MessageBox.success("Sales Order Created Successfully/n sales order number: " + oData.SalesOrder, {
                        onClose: this.onNavBack.bind(this)
                    });
                }.bind(this),
                error: function () {
                    this.getView().setBusy(false);
                    MessageBox.error("Error creating order. Please check data master rules.");
                }.bind(this)
            });
        },

        onNavBack: function () {
            var oHistory = History.getInstance();
            var sPreviousHash = oHistory.getPreviousHash();
            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                this.getOwnerComponent().getRouter().navTo("RouteView1", {}, true);
            }
        }
    });
});