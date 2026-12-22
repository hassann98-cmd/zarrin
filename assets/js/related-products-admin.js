/* global jQuery */
(function ($) {
  'use strict';

  function bindOrderedProductSelect(selectId, orderInputName) {
    var select = document.getElementById(selectId);
    var orderField = document.querySelector('input[name="' + orderInputName + '"]');
    if (!select || !orderField) return;

    function cleanId(value) {
      var id = String(value || '').trim();
      return /^\d+$/.test(id) && id !== '0' ? id : '';
    }

    var selected = Array.prototype.map.call(select.selectedOptions || [], function (option) {
      return cleanId(option.value);
    }).filter(Boolean);
    var order = (orderField.value || '').split(',').map(cleanId).filter(function (id, index, ids) {
      return id && ids.indexOf(id) === index && selected.indexOf(id) !== -1;
    });
    selected.forEach(function (id) {
      if (order.indexOf(id) === -1) order.push(id);
    });

    function saveOrder() {
      orderField.value = order.join(',');
    }

    var $select = $(select);
    $select.on('select2:select.jluxeOrderedProducts', function (event) {
      var id = cleanId(event.params && event.params.data && event.params.data.id);
      if (!id) return;
      order = order.filter(function (existing) { return existing !== id; });
      order.push(id);
      saveOrder();
    });
    $select.on('select2:unselect.jluxeOrderedProducts', function (event) {
      var id = cleanId(event.params && event.params.data && event.params.data.id);
      order = order.filter(function (existing) { return existing !== id; });
      saveOrder();
    });
    $select.on('select2:clear.jluxeOrderedProducts', function () {
      order = [];
      saveOrder();
    });

    saveOrder();
  }

  $(function () {
    bindOrderedProductSelect('_jluxe_related_product_ids', '_jluxe_related_product_order');
    bindOrderedProductSelect('_jluxe_suggested_product_ids', '_jluxe_suggested_product_order');
  });
})(jQuery);
