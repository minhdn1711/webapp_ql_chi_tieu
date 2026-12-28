import { useState, useEffect } from 'react';

export const useTransactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchTransactions = async () => {
    try {
      const res = await fetch('/api/transactions');
      if (res.ok) {
        const data = await res.json();
        // Giao dịch 0 đ chỉ để giữ khoản nợ cũ (xem server/scripts/giu-lai-no.js), không hiện trong danh sách
        setTransactions(data.filter(t => t.amount !== 0));
      }
      setError(!res.ok);
    } catch (error) {
      console.error('Error fetching transactions:', error);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const addTransaction = async (newTransaction) => {
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newTransaction)
      });
      if (res.ok) {
        fetchTransactions();
      }
      return res;
    } catch (error) {
      console.error('Error saving transaction:', error);
      throw error;
    }
  };

  const deleteTransaction = async (id) => {
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchTransactions();
      }
      return res;
    } catch (error) {
      console.error('Error deleting transaction:', error);
      throw error;
    }
  };

  const updateTransaction = async (id, updatedData) => {
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedData)
      });
      if (res.ok) {
        fetchTransactions();
      }
      return res;
    } catch (error) {
      console.error('Error updating transaction:', error);
      throw error;
    }
  };

  return {
    transactions,
    loading,
    error,
    reload: fetchTransactions,
    addTransaction,
    deleteTransaction,
    updateTransaction
  };
};
